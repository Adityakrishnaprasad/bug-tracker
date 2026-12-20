import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useToast } from "../context/useToast";

export default function Register() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  // Same rules as the backend, so the user gets quick feedback
  function validate(): string | null {
    if (name.trim().length < 2) return "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Enter a valid email";
    if (password.length < 8) return "Password needs 8+ characters";
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use letters and numbers";
    if (password !== confirm) return "Passwords do not match";
    return null;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }

    setLoading(true);
    try {
      await api("/auth/register", {
        method: "POST",
        body: { name: name.trim(), email: email.trim(), password },
      });
      toast.success("Account created");
      setDone(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a link to ${email.trim()}.`}>
        <p className="note">Open the link to activate your account, then log in.</p>
        <p className="note dev-note">
          Dev mode: the link is printed in the backend terminal.
        </p>
        <Link className="btn" to="/login">
          Go to login
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            maxLength={100}
            placeholder="Asha Rao"
          />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            maxLength={255}
            placeholder="you@company.com"
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder="8+ characters, letters and numbers"
          />
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <PasswordInput
            id="confirm"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
          />
        </div>
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
