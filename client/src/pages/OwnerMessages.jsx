import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../config";

const dateTime = (value) => value ? new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) : "";
const money = (value) => `Rs. ${Number(value || 0).toLocaleString("en-PK")}`;

export default function OwnerMessages() {
  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadInbox = useCallback(async () => {
    const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
    try {
      const [inboxResponse, countResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/purchase-requests/inbox`, { headers }),
        fetch(`${API_BASE_URL}/purchase-requests/inbox/unread-count`, { headers })
      ]);
      const [inboxData, countData] = await Promise.all([inboxResponse.json(), countResponse.json()]);
      if (!inboxResponse.ok) throw new Error(inboxData.message || "Unable to load inbox");
      setThreads(Array.isArray(inboxData) ? inboxData : []);
      setUnreadCount(Number(countData.unreadCount || 0));
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Unable to load inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();
    const timer = window.setInterval(loadInbox, 20000);
    return () => window.clearInterval(timer);
  }, [loadInbox]);

  const openThread = async (thread) => {
    setActiveId(thread._id);
    setDraft("");
    const unreadMessages = (thread.messages || []).filter((message) => message.senderRole === "customer" && !message.readByOwnerAt).length || (!thread.messages?.length && thread.customerMessage && !thread.ownerNote ? 1 : 0);
    if (!unreadMessages) return;
    try {
      await fetch(`${API_BASE_URL}/purchase-requests/${thread._id}/messages/read`, { method: "PATCH", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      const now = new Date().toISOString();
      setThreads((rows) => rows.map((row) => row._id === thread._id ? { ...row, messages: (row.messages || []).map((message) => message.senderRole === "customer" && !message.readByOwnerAt ? { ...message, readByOwnerAt: now } : message) } : row));
      setUnreadCount((count) => Math.max(0, count - unreadMessages));
    } catch { /* Keep the thread visible if marking it read fails. */ }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeId) return;
    setSending(true); setError(""); setNotice("");
    try {
      const response = await fetch(`${API_BASE_URL}/purchase-requests/${activeId}/reply`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: JSON.stringify({ message: body })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send reply");
      setThreads((rows) => rows.map((row) => row._id === activeId ? { ...row, ...data, customer: row.customer, car: row.car } : row));
      setDraft("");
      setNotice("Reply sent to the customer.");
    } catch (sendError) { setError(sendError.message || "Unable to send reply."); }
    finally { setSending(false); }
  };

  const activeThread = threads.find((thread) => thread._id === activeId);
  const messagesFor = (thread) => {
    if (thread.messages?.length) return thread.messages;
    const legacy = [];
    if (thread.customerMessage) legacy.push({ _id: "legacy-customer", senderRole: "customer", body: thread.customerMessage, createdAt: thread.createdAt });
    if (thread.ownerNote) legacy.push({ _id: "legacy-owner", senderRole: "owner", body: thread.ownerNote, createdAt: thread.updatedAt });
    return legacy;
  };

  return <main className="owner-messages-page">
    <header><div><span className="dashboard-kicker">OWNER OFFICE</span><h1>Messages</h1><p>Customer offers and replies about cars in your inventory.</p></div><strong className="owner-messages-unread">{unreadCount} unread</strong></header>
    {error && <p className="dashboard-error" role="alert">{error}</p>}
    {notice && <p className="sales-inline-notice" role="status">{notice}</p>}
    {loading ? <p>Loading messages…</p> : threads.length === 0 ? <div className="my-account-empty">No customer messages yet.</div> : <div className="owner-messages-layout">
      <nav className="owner-message-list" aria-label="Customer conversations">{threads.map((thread) => {
        const customer = thread.customer || {};
        const car = thread.car || {};
        const threadMessages = messagesFor(thread);
        const unread = (thread.messages || []).filter((message) => message.senderRole === "customer" && !message.readByOwnerAt).length;
        const latest = threadMessages[threadMessages.length - 1];
        return <button type="button" key={thread._id} className={activeId === thread._id ? "is-active" : ""} onClick={() => openThread(thread)}><strong>{customer.name || "Customer"}</strong><span>{car.company} {car.model} · {money(thread.askingPrice || car.askingPrice || thread.salePrice)}</span><small>{latest?.body || "Purchase request"}</small>{unread > 0 && <b>{unread}</b>}</button>;
      })}</nav>
      {activeThread ? <section className="owner-message-thread" aria-label="Conversation">
        <header><div><h2>{activeThread.customer?.name || "Customer"}</h2><p>{activeThread.car?.company} {activeThread.car?.model} · asking price {money(activeThread.askingPrice || activeThread.car?.askingPrice || activeThread.salePrice)}</p></div>{activeThread.customer?.phone && <a href={`tel:${activeThread.customer.phone}`}>{activeThread.customer.phone}</a>}</header>
        <div className="owner-message-history">{messagesFor(activeThread).map((message) => <article key={message._id} className={`owner-message-bubble ${message.senderRole === "owner" ? "from-owner" : "from-customer"}`}><strong>{message.senderRole === "owner" ? "You" : activeThread.customer?.name || "Customer"}</strong><p>{message.body}</p><time>{dateTime(message.createdAt)}</time></article>)}</div>
        {!messagesFor(activeThread).length && <p className="owner-message-empty">No messages in this request yet. You can ask the customer a question here.</p>}
        <form onSubmit={sendReply}><label htmlFor="owner-message-reply">Reply to customer</label><textarea id="owner-message-reply" rows="3" maxLength={1000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a reply…" required /><button type="submit" disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send message"}</button></form>
      </section> : <div className="owner-message-empty">Choose a conversation to read and reply.</div>}
    </div>}
  </main>;
}
