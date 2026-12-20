import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing in .env`);
  return value;
}

export const JWT_SECRET = required("JWT_SECRET");

// How long each pass lasts. You can change them in .env (e.g. ACCESS_TOKEN_MINUTES=1 to test).
export const ACCESS_TOKEN_MINUTES = Number(process.env.ACCESS_TOKEN_MINUTES) || 15;
export const REFRESH_TOKEN_DAYS = Number(process.env.REFRESH_TOKEN_DAYS) || 7;
