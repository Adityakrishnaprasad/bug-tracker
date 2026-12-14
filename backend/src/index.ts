import express from "express";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.disable("x-powered-by"); // don't tell attackers we use Express
app.use(express.json()); // read JSON from requests

// Health check: lets us (and Render later) see that the API is running
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
