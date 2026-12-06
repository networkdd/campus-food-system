import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../auth.jsx";

export default function Auth({ mode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!/^[^@\s]+@[^@\s]+\.edu$/i.test(f.email)) return setError("Use your university email address (ending in .edu).");
    if (isRegister && f.password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      const user = isRegister ? await register(f.email, f.password, f.name) : await login(f.email, f.password);
      nav(homeFor(user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <form onSubmit={submit} className="card stack">
        <h1>{isRegister ? "Create your account" : "Sign in"}</h1>
        {isRegister && (
          <label>Name<input value={f.name} onChange={set("name")} required autoComplete="name" /></label>
        )}
        <label>University email<input type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></label>
        <label>Password<input type="password" value={f.password} onChange={set("password")} required autoComplete="current-password" /></label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{isRegister ? "Create account" : "Sign in"}</button>
        <p className="muted">
          {isRegister ? <>Have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
