import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { API_BASE_URL } from "../config";

function Login() {
  const location = useLocation();
  const from = location.state?.from;

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [reset, setReset] = useState({ phone: "", code: "", newPassword: "" });
  const [resetMessage, setResetMessage] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Login failed");
        return;
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // Full reload so the navbar picks up the new session
      window.location.href = data.user.role === "owner" ? from || "/admin" : "/my-account";
    } catch {
      setError("Cannot connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const requestResetCode = async () => {
    setResetLoading(true);
    setResetMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/phone-otp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: reset.phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send code");
      setReset((value) => ({ ...value, code: "" }));
      setResetMessage("SMS code sent to that phone number.");
    } catch (resetError) {
      setResetMessage(resetError.message || "Unable to send SMS code.");
    } finally {
      setResetLoading(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    setResetMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reset) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to reset password");
      setResetMessage(data.message || "Password reset. You can now log in.");
      setReset({ phone: "", code: "", newPassword: "" });
    } catch (resetError) {
      setResetMessage(resetError.message || "Unable to reset password.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <section className="auth-box">
        <form onSubmit={handleLogin}>
        <h1>Bilal Motors</h1>
        <h2>Welcome Back</h2>

        {error && <p className="form-error" role="alert">{error}</p>}

        <input
          type="text"
          placeholder="Email Address or Mobile Number"
          autoComplete="username"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>

        </form>
        <button type="button" className="auth-forgot-link" onClick={() => { setResetOpen((value) => !value); setResetMessage(""); }}>{resetOpen ? "Close password recovery" : "Forgot password?"}</button>
        {resetOpen && <form className="auth-reset-form" onSubmit={handlePasswordReset}>
          <h3>Recover with your verified phone</h3>
          <p>Use the phone number saved on your account. Owners must first add a recovery phone in Owner Settings.</p>
          <input type="tel" autoComplete="tel" placeholder="Registered mobile number" value={reset.phone} onChange={(e) => setReset((value) => ({ ...value, phone: e.target.value }))} required />
          <button type="button" className="auth-reset-send" onClick={requestResetCode} disabled={resetLoading || reset.phone.length < 7}>{resetLoading ? "Sending…" : "Send SMS code"}</button>
          <input inputMode="numeric" autoComplete="one-time-code" placeholder="SMS verification code" value={reset.code} onChange={(e) => setReset((value) => ({ ...value, code: e.target.value }))} required />
          <input type="password" autoComplete="new-password" minLength={8} placeholder="New password (admin: 12+ characters)" value={reset.newPassword} onChange={(e) => setReset((value) => ({ ...value, newPassword: e.target.value }))} required />
          <button type="submit" disabled={resetLoading}>{resetLoading ? "Resetting…" : "Verify code and reset password"}</button>
          {resetMessage && <p role="status">{resetMessage}</p>}
        </form>}

        <p>
          Don't have an account? <Link to="/register">Register</Link>
        </p>
      </section>
    </div>
  );
}

export default Login;
