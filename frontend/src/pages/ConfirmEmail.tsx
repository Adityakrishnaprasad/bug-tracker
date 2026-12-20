import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import AuthLayout from "../components/AuthLayout";

type Status = "loading" | "ok" | "fail";

export default function ConfirmEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<Status>(token ? "loading" : "fail");
  const started = useRef(false);

  useEffect(() => {
    // A link works only once, so call the API only one time
    if (!token || started.current) return;
    started.current = true;

    api("/auth/confirm", { method: "POST", body: { token } })
      .then(() => setStatus("ok"))
      .catch(() => setStatus("fail"));
  }, [token]);

  if (status === "loading") {
    return (
      <AuthLayout title="Confirming..." subtitle="Please wait a moment.">
        <div className="spinner" />
      </AuthLayout>
    );
  }

  if (status === "ok") {
    return (
      <AuthLayout title="Email confirmed" subtitle="Your account is ready.">
        <Link className="btn" to="/login">
          Log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Link not valid" subtitle="It may be expired or already used.">
      <Link className="btn" to="/register">
        Back to sign up
      </Link>
    </AuthLayout>
  );
}
