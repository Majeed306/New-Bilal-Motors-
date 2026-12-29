import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

const dateTime = (value) => new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" });
const relativeTime = (value) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export default function Notifications() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load notifications");
      setRows(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
      setError("");
    } catch (loadError) { setError(loadError.message || "Unable to load notifications"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (row) => {
    if (row.readAt) return row;
    const response = await fetch(`${API_BASE_URL}/notifications/${row._id}/read`, { method: "PATCH", headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Unable to update notification");
    setRows((items) => items.map((item) => item._id === row._id ? data.notification : item));
    setUnreadCount(Number(data.unreadCount || 0));
    return data.notification;
  };

  const openRow = async (row) => {
    try { await markRead(row); navigate(row.link || "/admin"); }
    catch (actionError) { setError(actionError.message || "Unable to open notification"); }
  };

  const markAllRead = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/read-all`, { method: "PATCH", headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to mark notifications as read");
      const now = new Date().toISOString();
      setRows((items) => items.map((item) => ({ ...item, readAt: item.readAt || now })));
      setUnreadCount(0);
    } catch (actionError) { setError(actionError.message || "Unable to mark notifications as read"); }
  };

  return <main className="notifications-page">
    <header className="notifications-page-heading"><div><span className="dashboard-kicker">OWNER OFFICE</span><h1>Notifications</h1><p>Recent alerts and updates for your dealership.</p></div><button type="button" onClick={markAllRead} disabled={!unreadCount}>Mark all as read <span>{unreadCount}</span></button></header>
    <p className="notifications-unread-summary">{unreadCount} unread notification{unreadCount === 1 ? "" : "s"}</p>
    {error && <p className="dashboard-error" role="alert">{error}</p>}
    {loading ? <p>Loading notifications…</p> : rows.length ? <div className="notifications-history">{rows.map((row) => <article key={row._id} className={row.readAt ? "is-read" : "is-unread"}>
      <button type="button" className="notifications-history-open" onClick={() => openRow(row)}><span className={`notification-type-icon type-${row.type}`}>{row.type === "payment" ? "₨" : row.type === "overdue" ? "!" : row.type === "car" ? "▣" : row.type === "purchase-request" ? "↗" : row.type === "enquiry" ? "✉" : "✓"}</span><span className="notifications-history-copy"><strong>{row.title}{!row.readAt && <em>New</em>}</strong><span>{row.message}</span><time>{relativeTime(row.createdAt)} · {dateTime(row.createdAt)}</time></span></button>
      {!row.readAt && <button className="notifications-mark-read" type="button" onClick={() => markRead(row).catch((actionError) => setError(actionError.message))}>Mark as read</button>}
    </article>)}</div> : <div className="notifications-empty"><strong>You're all caught up</strong><p>New payments, overdue installments, enquiries, and inventory updates will appear here.</p></div>}
  </main>;
}
