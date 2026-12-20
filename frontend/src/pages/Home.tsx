import { useNavigate } from "react-router-dom";
import { ApiError } from "../api";
import Logo from "../components/Logo";
import { useAuth } from "../context/useAuth";
import { useToast } from "../context/useToast";

export default function Home() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  async function onLogout() {
    try {
      await logout();
      toast.success("Logged out");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  }

  if (!user) return null;

  return (
    <div className="home">
      <header className="topbar">
        <Logo size={30} />
        <div className="topbar-right">
          <span className="user-name">{user.name}</span>
          <span className="chip chip-role">{user.role}</span>
          <button className="btn btn-ghost" onClick={onLogout}>
            Log out
          </button>
        </div>
      </header>

      <main className="home-main">
        <h1>Hello, {user.name.split(" ")[0]}</h1>
        <p className="muted">You are logged in as {user.email}.</p>
        <div className="empty-card">
          <strong>No bugs yet</strong>
          <span className="muted">The bug list will show up here in the next step.</span>
        </div>
      </main>
    </div>
  );
}
