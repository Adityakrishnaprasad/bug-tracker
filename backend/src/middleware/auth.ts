import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { JWT_SECRET } from "../config.js";

export type Role = "Admin" | "Developer" | "Tester";

// Guard 1: is the user logged in?
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = req.cookies?.access_token;
  if (!token) {
    res.status(401).json({ message: "Please log in" });
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) throw new Error("bad token");

    // Read the user from the database every time, so a block
    // or a role change works immediately
    const result = await pool.query(
      `SELECT id, name, email, role, is_blocked FROM users
       WHERE id = $1 AND is_confirmed = TRUE`,
      [Number(payload.sub)],
    );
    const user = result.rows[0];
    if (!user || user.is_blocked) throw new Error("not allowed");

    res.locals.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ message: "Please log in again" });
  }
}

// Guard 2: does the user have the right role?
export function requireRole(...roles: Role[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(res.locals.user?.role)) {
      res.status(403).json({ message: "You don't have access" });
      return;
    }
    next();
  };
}
