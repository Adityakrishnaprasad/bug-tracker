import { createContext } from "react";

export type Role = "Admin" | "Developer" | "Tester";

export type User = { id: number; name: string; email: string; role: Role };

export type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthState | null>(null);
