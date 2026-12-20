import express from "express";
import { pool } from "./db.js";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth.js";
import { apiLimiter } from "./middleware/rateLimit.js";


const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.disable("x-powered-by"); // don't tell attackers we use Express
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(cookieParser());
app.use(express.json()); // read JSON from requests

// Health check: lets us (and Render later) see that the API is running
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Database check: tells us if the API can reach PostgreSQL
app.get("/api/health/db", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ db: "ok" });
  } catch {
    res.status(500).json({ db: "down" });
  }
});

app.use("/api", apiLimiter);
app.use("/api/auth", authRouter);

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});