import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { loginLimiter, refreshLimiter, registerLimiter } from "../middleware/rateLimit.js";
import {
  clearSessionCookies,
  revokeAllSessions,
  sha256,
  startSession,
} from "../utils/session.js";

export const authRouter = Router();

// Rules for the data the user sends
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[A-Za-z]/, "Password needs a letter")
    .regex(/[0-9]/, "Password needs a number"),
});

authRouter.post("/register", registerLimiter, async (req, res) => {
  // 1. Check the input
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Please check your details",
      errors: parsed.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
    return;
  }

  const { name, email, password } = parsed.data;

  // 2. Scramble the password
  const passwordHash = await bcrypt.hash(password, 12);

  // 3. Make a random confirm token. Save only its hash.
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const client = await pool.connect();
  try {
    // All-or-nothing: if one insert fails, none is saved
    await client.query("BEGIN");

    const result = await client.query(
      "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id",
      [name, email, passwordHash],
    );

    await client.query(
      `INSERT INTO email_tokens (user_id, token_hash, type, expires_at)
       VALUES ($1, $2, 'confirm_email', NOW() + INTERVAL '24 hours')`,
      [result.rows[0].id, tokenHash],
    );

    await client.query("COMMIT");

    // For now, show the link in the terminal instead of sending an email
    console.log(`Confirm link: ${process.env.CLIENT_URL}/confirm-email?token=${token}`);

    res.status(201).json({ message: "Account created. Please confirm your email." });
  } catch (err) {
    await client.query("ROLLBACK");
    if ((err as { code?: string }).code === "23505") {
      res.status(409).json({ message: "This email is already registered" });
      return;
    }
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  } finally {
    client.release();
  }
});


const confirmSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});

authRouter.post("/confirm", async (req, res) => {
  const parsed = confirmSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid or expired link" });
    return;
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(parsed.data.token)
    .digest("hex");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Use the token only if it is valid, not used, and not expired
    const result = await client.query(
      `UPDATE email_tokens SET used_at = NOW()
       WHERE token_hash = $1 AND type = 'confirm_email'
         AND used_at IS NULL AND expires_at > NOW()
       RETURNING user_id`,
      [tokenHash],
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      res.status(400).json({ message: "Invalid or expired link" });
      return;
    }

    await client.query("UPDATE users SET is_confirmed = TRUE WHERE id = $1", [
      result.rows[0].user_id,
    ]);

    await client.query("COMMIT");
    res.status(200).json({ message: "Email confirmed. You can log in now." });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  } finally {
    client.release();
  }
});



// Used so the response time is the same when the email does not exist
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(72),
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid email or password" });
    return;
  }

  const { email, password } = parsed.data;

  try {
    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, is_confirmed, is_blocked
       FROM users WHERE email = $1`,
      [email],
    );
    const user = result.rows[0];

    // Always compare, even if the user is missing
    const passwordOk = await bcrypt.compare(
      password,
      user ? user.password_hash : DUMMY_HASH,
    );

    // Same message for wrong email and wrong password
    if (!user || !passwordOk) {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    if (user.is_blocked) {
      res.status(403).json({ message: "Your account is blocked" });
      return;
    }

    if (!user.is_confirmed) {
      res.status(403).json({ message: "Please confirm your email first" });
      return;
    }

    // Give the short pass (JWT) and the long refresh pass
    await startSession(res, user.id, user.role);

    res.status(200).json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  }
});

authRouter.post("/logout", async (req, res) => {
  // Cancel the refresh pass in the database, not only in the browser
  const token = req.cookies?.refresh_token;
  if (typeof token === "string") {
    try {
      await pool.query(
        "UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL",
        [sha256(token)],
      );
    } catch (err) {
      console.error(err);
    }
  }
  clearSessionCookies(res);
  res.status(200).json({ message: "Logged out" });
});

// Get a new short pass using the refresh pass
authRouter.post("/refresh", refreshLimiter, async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    clearSessionCookies(res);
    res.status(401).json({ message: "Please log in" });
    return;
  }

  try {
    const found = await pool.query(
      `SELECT id, user_id, revoked_at, expires_at > NOW() AS valid
       FROM refresh_tokens WHERE token_hash = $1`,
      [sha256(token)],
    );
    const row = found.rows[0];

    if (!row) {
      clearSessionCookies(res);
      res.status(401).json({ message: "Please log in" });
      return;
    }

    // An old pass is used again: it may be stolen. Cancel all passes of this user.
    if (row.revoked_at) {
      await revokeAllSessions(row.user_id);
      clearSessionCookies(res);
      res.status(401).json({ message: "Please log in again" });
      return;
    }

    if (!row.valid) {
      clearSessionCookies(res);
      res.status(401).json({ message: "Session expired" });
      return;
    }

    // Cancel the old pass. It works only once.
    const revoked = await pool.query(
      "UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL RETURNING id",
      [row.id],
    );
    if (revoked.rowCount === 0) {
      clearSessionCookies(res);
      res.status(401).json({ message: "Please log in" });
      return;
    }

    const result = await pool.query(
      "SELECT id, role, is_blocked, is_confirmed FROM users WHERE id = $1",
      [row.user_id],
    );
    const user = result.rows[0];
    if (!user || user.is_blocked || !user.is_confirmed) {
      await revokeAllSessions(row.user_id);
      clearSessionCookies(res);
      res.status(401).json({ message: "Please log in" });
      return;
    }

    await startSession(res, user.id, user.role);
    res.status(200).json({ message: "Session renewed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
  }
});

// Who am I? Works only when logged in
authRouter.get("/me", requireAuth, (_req, res) => {
  res.status(200).json({ user: res.locals.user });
});
