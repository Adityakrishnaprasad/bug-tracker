import crypto from "node:crypto";
import type { Response } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { ACCESS_TOKEN_MINUTES, JWT_SECRET, REFRESH_TOKEN_DAYS } from "../config.js";

const base = {
  httpOnly: true, // JavaScript cannot read these cookies
  secure: process.env.NODE_ENV === "production", // https only in production
  sameSite: "lax" as const,
};

// Access pass: sent on every request
export const ACCESS_COOKIE = { ...base, path: "/" };
// Refresh pass: sent only to /api/auth/*
export const REFRESH_COOKIE = { ...base, path: "/api/auth" };

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

// Give the user both passes after login or refresh
export async function startSession(res: Response, userId: number, role: string): Promise<void> {
  // Short pass (JWT): holds the user id, valid for a few minutes
  const accessToken = jwt.sign({ role }, JWT_SECRET, {
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_MINUTES * 60,
  });

  // Long pass: random text. Only its hash is saved in the database.
  const refreshToken = crypto.randomBytes(32).toString("hex");
  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + make_interval(days => $3))`,
    [userId, sha256(refreshToken), REFRESH_TOKEN_DAYS],
  );

  res.cookie("access_token", accessToken, {
    ...ACCESS_COOKIE,
    maxAge: ACCESS_TOKEN_MINUTES * 60 * 1000,
  });
  res.cookie("refresh_token", refreshToken, {
    ...REFRESH_COOKIE,
    maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  });
}

// Cancel every refresh pass of a user (stolen pass, block, etc.)
export async function revokeAllSessions(userId: number): Promise<void> {
  await pool.query(
    "UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId],
  );
}

export function clearSessionCookies(res: Response): void {
  res.clearCookie("access_token", ACCESS_COOKIE);
  res.clearCookie("refresh_token", REFRESH_COOKIE);
}
