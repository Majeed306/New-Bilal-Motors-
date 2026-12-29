import { useEffect, useState } from "react";
import { BUSINESS, API_BASE_URL } from "../config";
import { getActiveUser } from "../utils/auth";

export default function OwnerSettings() {
  const owner = getActiveUser();
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [recoveryPhone, setRecoveryPhone] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [recoveryStatus, setRecoveryStatus] = useState("");
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  useEffect(() => {
    fetch(`${API_BASE_URL}/auth/owner/recovery-phone`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((response) => response.json())
      .then((data) => { setRecoveryStatus(data.configured ? `Recovery phone on file: ${data.maskedPhone}` : "No recovery phone is set yet."); })
      .catch(() => setRecoveryStatus("Unable to check recovery phone."));
  }, []);
  async function requestRecoveryCode() {
    setRecoveryBusy(true); setRecoveryStatus(""); setVerificationToken("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/phone-otp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: recoveryPhone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send code");
      setRecoveryCode("");
      setRecoveryStatus("SMS verification code sent.");
    } catch (error) { setRecoveryStatus(error.message || "Unable to send code."); }
    finally { setRecoveryBusy(false); }
  }
  async function verifyRecoveryPhone() {
    setRecoveryBusy(true); setRecoveryStatus("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/phone-otp/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: recoveryPhone, code: recoveryCode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Phone verification failed");
      setVerificationToken(data.verificationToken); setRecoveryStatus("Phone verified. Save it to enable password recovery.");
    } catch (error) { setRecoveryStatus(error.message || "Phone verification failed."); }
    finally { setRecoveryBusy(false); }
  }
  async function saveRecoveryPhone() {
    setRecoveryBusy(true); setRecoveryStatus("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/owner/recovery-phone`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify({ phone: recoveryPhone, verificationToken }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save recovery phone");
      setRecoveryStatus(`Verified recovery phone saved: ••••${data.phone.slice(-4)}`); setRecoveryPhone(""); setRecoveryCode(""); setVerificationToken("");
    } catch (error) { setRecoveryStatus(error.message || "Unable to save recovery phone."); }
    finally { setRecoveryBusy(false); }
  }
  async function updatePassword(event) {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/owner/change-password`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify(passwords) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Password update failed");
      if (data.token) localStorage.setItem("token", data.token);
      setPasswords({ currentPassword: "", newPassword: "" }); setMessage("Admin password updated.");
    } catch (error) { setMessage(error.message || "Password update failed."); }
    finally { setSaving(false); }
  }
  return <main className="owner-settings-page"><span className="bm-public-eyebrow">OWNER OFFICE</span><h1>Settings</h1><p>Showroom contact details and admin account.</p>
    <section><h2>Showroom information</h2><dl><div><dt>Showroom</dt><dd>{BUSINESS.name}</dd></div><div><dt>Owner</dt><dd>{BUSINESS.owner}</dd></div><div><dt>Phone / WhatsApp</dt><dd>{BUSINESS.phoneDisplay}</dd></div><div><dt>Address</dt><dd>{BUSINESS.address}</dd></div></dl></section>
    <section><h2>Admin profile</h2><dl><div><dt>Name</dt><dd>{owner?.name || BUSINESS.owner}</dd></div><div><dt>Role</dt><dd>Showroom owner</dd></div></dl>
      <form className="owner-recovery-form" onSubmit={(event) => { event.preventDefault(); if (verificationToken) saveRecoveryPhone(); else verifyRecoveryPhone(); }}><h3>Password recovery phone</h3><p>Verify a phone you control. Password reset codes will be sent to this number.</p><p role="status">{recoveryStatus}</p><label>Mobile number<input type="tel" autoComplete="tel" value={recoveryPhone} onChange={(event) => { setRecoveryPhone(event.target.value); setVerificationToken(""); }} placeholder="+92…" required /></label><div className="owner-recovery-actions"><button type="button" onClick={requestRecoveryCode} disabled={recoveryBusy || recoveryPhone.length < 7}>{recoveryBusy ? "Please wait…" : "Send verification code"}</button><input inputMode="numeric" autoComplete="one-time-code" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} placeholder="SMS code" aria-label="SMS verification code" required /><button type="submit" disabled={recoveryBusy || recoveryCode.length < 4}>{verificationToken ? "Save verified phone" : "Verify phone"}</button></div></form>
      <form onSubmit={updatePassword}><h3>Change password</h3><label>Current password<input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords((value) => ({ ...value, currentPassword: event.target.value }))} required /></label><label>New password (12+ characters)<input type="password" minLength={12} autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords((value) => ({ ...value, newPassword: event.target.value }))} required /></label><button disabled={saving}>{saving ? "Saving…" : "Update password"}</button>{message && <p role="status">{message}</p>}</form></section>
  </main>;
}
