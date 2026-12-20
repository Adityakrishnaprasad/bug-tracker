const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Options = { method?: "GET" | "POST"; body?: unknown };

async function send(path: string, options: Options): Promise<Response> {
  try {
    return await fetch(`${BASE}${path}`, {
      method: options.method ?? "GET",
      credentials: "include", // send the cookies
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError("Server not reachable", 0);
  }
}

// If many requests fail at the same time, renew the pass only once
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// One place to call the backend.
// On 401 it renews the short pass with the refresh pass, then tries again once.
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options);

  const canRenew = !path.startsWith("/auth/") || path === "/auth/me";
  if (res.status === 401 && canRenew && (await refreshSession())) {
    res = await send(path, options);
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message =
      res.status === 429
        ? "Too many tries, wait a bit"
        : ((data as { message?: string }).message ?? "Something went wrong");
    throw new ApiError(message, res.status);
  }
  return data as T;
}
