import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function Loader() {
  return (
    <div className="page-loader">
      <div className="spinner" />
    </div>
  );
}

// Only for logged-in users
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

// Only for visitors (login and register). Logged-in users go home.
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}
