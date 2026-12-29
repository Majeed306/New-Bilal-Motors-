import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL, BUSINESS } from "../config";
import { getActiveUser } from "../utils/auth";

const money = (value) => `Rs. ${Number(value || 0).toLocaleString("en-PK")}`;
const date = (value) => value ? new Date(value).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" }) : "—";

function summarizeSale(sale) {
  const downPayment = sale.downPaymentVoid?.voidedAt ? 0 : Number(sale.downPayment || 0);
  const paid = downPayment + (sale.payments || []).filter((payment) => !payment.voidedAt).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const balance = Math.max(0, Number(sale.salePrice || 0) - paid);
  let remainingCredit = Math.max(0, paid - downPayment);
  const nextInstallment = (sale.installmentSchedule || []).find((installment) => {
    const covered = Math.min(remainingCredit, Number(installment.amount || 0));
    remainingCredit -= covered;
    return Number(installment.amount || 0) - covered > 0;
  });
  return { paid, balance, nextInstallment };
}

export default function CustomerAccount() {
  const [profile, setProfile] = useState(null);
  const [sales, setSales] = useState([]);
  const [purchaseRequests, setPurchaseRequests] = useState([]);
  const [messageDrafts, setMessageDrafts] = useState({});
  const [sendingMessageId, setSendingMessageId] = useState("");
  const [newReplyCount, setNewReplyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [message, setMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const token = localStorage.getItem("token");
  const sessionUser = getActiveUser();

  useEffect(() => {
    let active = true;
    const applyRequests = (rows) => {
      const requests = Array.isArray(rows) ? rows : [];
      const unread = requests.filter((row) => (row.messages || []).some((item) => item.senderRole === "owner" && !item.readByCustomerAt) || (!row.messages?.length && row.ownerNote));
      if (active) { setPurchaseRequests(requests); setNewReplyCount(unread.reduce((total, row) => total + (row.messages || []).filter((item) => item.senderRole === "owner" && !item.readByCustomerAt).length + (!row.messages?.length && row.ownerNote ? 1 : 0), 0)); }
      unread.forEach((row) => fetch(`${API_BASE_URL}/purchase-requests/mine/${row._id}/messages/read`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }).catch(() => {}));
      unread.forEach((row) => fetch(`${API_BASE_URL}/purchase-requests/mine/${row._id}/messages/read`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }).catch(() => {}));
    };
    async function loadAccount() {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [profileResponse, salesResponse, requestsResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/auth/me`, { headers }),
          fetch(`${API_BASE_URL}/sales/mine`, { headers }),
          fetch(`${API_BASE_URL}/purchase-requests/mine`, { headers })
        ]);
        const [profileData, salesData, requestsData] = await Promise.all([profileResponse.json(), salesResponse.json(), requestsResponse.json()]);
        if (!profileResponse.ok) throw new Error(profileData.message || "Unable to load your profile.");
        if (!salesResponse.ok) throw new Error(salesData.message || "Unable to load your vehicles and payments.");
        if (!requestsResponse.ok) throw new Error(requestsData.message || "Unable to load purchase requests.");
        if (active) { setProfile(profileData); setSales(Array.isArray(salesData) ? salesData : []); applyRequests(requestsData); }
      } catch (loadError) {
        if (active) setError(loadError.message || "Unable to load your account.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAccount();
    const refreshMessages = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/purchase-requests/mine`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const rows = await response.json();
        if (active) applyRequests(rows);
      } catch { /* Keep the current inbox visible while the API reconnects. */ }
    };
    const messageTimer = window.setInterval(refreshMessages, 15000);
    return () => { active = false; window.clearInterval(messageTimer); };
  }, [token]);

  const summaries = useMemo(() => sales.map((sale) => ({ sale, ...summarizeSale(sale) })), [sales]);
  const outstanding = summaries.reduce((total, entry) => total + entry.balance, 0);
  const totalPaid = summaries.reduce((total, entry) => total + entry.paid, 0);

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError(""); setMessage(""); setSavingPassword(true);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Password update failed.");
      if (data.token) localStorage.setItem("token", data.token);
      setMessage("Your password has been changed successfully.");
      setCurrentPassword(""); setNewPassword("");
    } catch (saveError) {
      setPasswordError(saveError.message || "Password update failed.");
    } finally {
      setSavingPassword(false);
    }
  };

  const sendCustomerMessage = async (event, request) => {
    event.preventDefault();
    const body = String(messageDrafts[request._id] || "").trim();
    if (!body) return;
    setSendingMessageId(request._id); setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/purchase-requests/mine/${request._id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: body })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send message.");
      setPurchaseRequests((rows) => rows.map((row) => row._id === request._id ? { ...row, ...data, car: row.car } : row));
      setMessageDrafts((drafts) => ({ ...drafts, [request._id]: "" }));
    } catch (messageError) { setError(messageError.message || "Unable to send message."); }
    finally { setSendingMessageId(""); }
  };

  return (
    <main className="my-account-page">
      <header className="my-account-heading">
        <div><span className="bm-public-eyebrow">CUSTOMER OFFICE</span><h1>Welcome, {profile?.name || sessionUser?.name || "Customer"}</h1><p>Your vehicles, payment progress, and receipts in one place.</p></div>
        <Link className="bm-public-outline-button" to="/">Browse available cars</Link>
      </header>

      {error && <p className="my-account-alert" role="alert">{error}</p>}
      {loading ? <p className="my-account-empty">Loading your account…</p> : !error && <>
        <section className="my-account-profile" aria-labelledby="account-profile-title">
          <h2 id="account-profile-title">Account details</h2>
          <div className="my-account-profile-grid">
            <div><span>Full name</span><strong>{profile?.name || "Not provided"}</strong></div>
            <div><span>Email</span><strong>{profile?.email || "Not provided"}</strong></div>
            <div><span>Phone</span><strong>{profile?.phone || "Not provided"}</strong></div>
            <div><span>Address</span><strong>{profile?.address || "Not provided"}</strong></div>
            <div><span>Account type</span><strong>{profile?.accountType === "registered" ? "Registered customer" : "Customer account"}</strong></div>
            <div><span>Member since</span><strong>{date(profile?.createdAt)}</strong></div>
          </div>
        </section>

        <section className="my-account-metrics" aria-label="Account summary">
          <div className="my-account-metric"><span>Vehicles purchased</span><strong>{sales.length}</strong></div>
          <div className="my-account-metric"><span>Total paid</span><strong>{money(totalPaid)}</strong></div>
          <div className="my-account-metric"><span>Remaining balance</span><strong>{money(outstanding)}</strong></div>
        </section>

        <section aria-labelledby="my-vehicles-title">
          <h2 id="my-vehicles-title">My vehicles &amp; payment history</h2>
          {sales.length === 0 ? <div className="my-account-empty"><strong>No vehicle purchases are linked to this account yet.</strong><p>If you bought a car from {BUSINESS.name}, call {BUSINESS.phoneDisplay} to link it to your account.</p></div> : (
            <div className="my-account-sales">
              {summaries.map(({ sale, paid, balance, nextInstallment }) => {
                const car = sale.car || sale.carDetails || {};
                return <article className="my-account-sale" key={sale._id}>
                  <h3>{[car.company, car.model, car.year].filter(Boolean).join(" ") || "Vehicle purchase"}</h3>
                  <div className="my-account-sale-meta"><span>Purchased {date(sale.saleDate || sale.createdAt)}</span>{car.registration && <span>Registration: {car.registration}</span>}{balance === 0 && <span>Paid in full</span>}</div>
                  <div className="my-account-sale-totals">
                    <div><span>Sale price</span><strong>{money(sale.salePrice)}</strong></div>
                    <div><span>Paid to date</span><strong>{money(paid)}</strong></div>
                    <div><span>Balance due</span><strong>{money(balance)}</strong></div>
                  </div>
                  {nextInstallment && balance > 0 && <p>Next scheduled installment: {money(nextInstallment.amount)} · due {date(nextInstallment.dueDate)}</p>}
                  <div className="my-account-receipts"><h4>Payment receipts</h4><ul>
                    {Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) > 0 && <li>Down payment · {money(sale.downPayment)} · {date(sale.saleDate || sale.createdAt)}</li>}
                    {(sale.payments || []).filter((payment) => !payment.voidedAt).map((payment, index) => <li key={payment._id || payment.receiptNumber || index}>{payment.receiptNumber || "Payment"} · {money(payment.amount)} · {date(payment.paidAt)}</li>)}
                    {!sale.downPaymentVoid?.voidedAt && !sale.downPayment && !(sale.payments || []).some((payment) => !payment.voidedAt) && <li>No payments recorded yet.</li>}
                  </ul></div>
                </article>;
              })}
            </div>
          )}
        </section>
        <section className="my-account-requests" aria-labelledby="my-requests-title">
          <h2 id="my-requests-title">Messages with the dealership {newReplyCount > 0 && <span className="customer-new-replies">{newReplyCount} new</span>}</h2>
          {purchaseRequests.length === 0 ? <div className="my-account-empty">No conversations yet. <Link to="/">Browse cars</Link> and send a purchase request to start one.</div> : purchaseRequests.map((request) => {
            const thread = request.messages?.length ? request.messages : [
              ...(request.customerMessage ? [{ _id: "legacy-customer", senderRole: "customer", body: request.customerMessage, createdAt: request.createdAt }] : []),
              ...(request.ownerNote ? [{ _id: "legacy-owner", senderRole: "owner", body: request.ownerNote, createdAt: request.updatedAt }] : [])
            ];
            return <article className="customer-message-thread" key={request._id}>
              <header><strong>{request.car ? `${request.car.company} ${request.car.model}` : "Vehicle"}</strong><span>{request.status} · Asking price {money(request.askingPrice || request.car?.askingPrice || request.salePrice)}</span></header>
              <div className="customer-message-history">{thread.map((item) => <div key={item._id} className={`customer-message-bubble ${item.senderRole === "owner" ? "from-owner" : "from-customer"}`}><strong>{item.senderRole === "owner" ? "Dealership" : "You"}</strong><p>{item.body}</p><time>{date(item.createdAt)}</time></div>)}{thread.length === 0 && <p>No messages yet. Send a message to the dealership below.</p>}</div>
              {!(["Converted", "Cancelled"].includes(request.status)) && <form onSubmit={(event) => sendCustomerMessage(event, request)}><label className="sr-only" htmlFor={`customer-message-${request._id}`}>Message the dealership</label><textarea id={`customer-message-${request._id}`} rows="2" maxLength={1000} value={messageDrafts[request._id] || ""} onChange={(event) => setMessageDrafts((drafts) => ({ ...drafts, [request._id]: event.target.value }))} placeholder="Write a message to the dealership…" required /><button type="submit" disabled={sendingMessageId === request._id || !String(messageDrafts[request._id] || "").trim()}>{sendingMessageId === request._id ? "Sending…" : "Send message"}</button></form>}
            </article>;
          })}
        </section>
      </>}

      <form className="my-account-password" onSubmit={changePassword}>
        <h2>Security</h2><p>Change your account password at any time.</p>
        {passwordError && <p className="my-account-alert" role="alert">{passwordError}</p>}
        {message && <p className="my-account-success" role="status">{message}</p>}
        <input type="password" autoComplete="current-password" placeholder="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
        <input type="password" autoComplete="new-password" minLength={8} placeholder="New password (at least 8 characters)" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
        <button disabled={savingPassword}>{savingPassword ? "Updating…" : "Update password"}</button>
      </form>
    </main>
  );
}
