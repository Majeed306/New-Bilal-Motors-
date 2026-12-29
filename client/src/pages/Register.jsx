import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [smsAvailable, setSmsAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/auth/phone-otp/status`).then((response) => response.json()).then((data) => { if (active) setSmsAvailable(Boolean(data.available)); }).catch(() => { if (active) setSmsAvailable(false); });
    return () => { active = false; };
  }, []);

  const requestCode = async () => {
    setError(""); setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/phone-otp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not send code");
      setError("Verification code sent by SMS.");
    } catch (err) { setError(err.message || "Could not send verification code. Please try again later."); }
    finally { setLoading(false); }
  };

  const verifyCode = async () => {
    setError(""); setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/phone-otp/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Code verification failed");
      setVerificationToken(data.verificationToken);
      setError("Phone verified.");
    } catch (err) { setError(err.message || "Code verification failed"); }
    finally { setLoading(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, fatherName, email, phone, password, verificationToken })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Registration failed");
        return;
      }

      navigate("/login");
    } catch {
      setError("Cannot connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-box" onSubmit={handleRegister}>
        <h1>Bilal Motors</h1>
        <h2>Create Account</h2>

        {error && <p className="form-error" role="alert">{error}</p>}

        <input
          type="text"
          placeholder="Full Name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input type="text" placeholder="Father's Name (optional)" autoComplete="off" value={fatherName} onChange={(e) => setFatherName(e.target.value)} />

        <input
          type="email"
          placeholder="Email Address"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input type="tel" placeholder="Mobile number" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setCode(""); setVerificationToken(""); setError(""); }} required />
        {smsAvailable && !verificationToken && <div className="register-phone-verify"><input type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="SMS verification code" value={code} onChange={(e) => setCode(e.target.value)} aria-label="SMS verification code"/><button type="button" onClick={requestCode} disabled={loading || phone.length < 7}>{loading ? "Sending…" : "Send code"}</button><button type="button" onClick={verifyCode} disabled={loading || code.length < 4}>{loading ? "Checking…" : "Verify phone"}</button></div>}
        {verificationToken && <p className="register-sms-note">Phone verified. Your account is ready to register.</p>}
        {!verificationToken && <p className="register-sms-note" role="status">Phone verification is optional. You can register without SMS; verifying your phone lets you recover a forgotten password later.</p>}

        <input
          type="password"
          placeholder="Password (minimum 8 characters)"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />

        <input type="password" placeholder="Confirm password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} required />

        <button type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Register"}
        </button>

        <p>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}

export default Register;
