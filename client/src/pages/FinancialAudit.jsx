import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config";

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;
const date = (value) => value ? new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi" }) : "—";

export default function FinancialAudit() {
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(`${API_BASE_URL}/sales/audit`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message || "Unable to load audit history"); setRecords(data); })
      .catch((loadError) => setError(loadError.message || "Unable to load audit history"))
      .finally(() => setLoading(false));
  }, []);

  return <section className="financial-audit-page">
    <h1>Financial audit history</h1>
    <p>Voided and cancelled ledger entries remain here for review.</p>
    {error && <p role="alert">{error}</p>}
    {loading ? <p>Loading audit history…</p> : records.length === 0 ? <p>No voided entries found.</p> :
      <div className="financial-audit-list">{records.map((sale) => <article key={sale._id}>
        <header><strong>{sale.customer?.name || "Customer"}</strong><span>{sale.customer?.phone || ""}</span><small>Sale {String(sale._id).slice(-8).toUpperCase()}</small></header>
        {sale.voidedAt && <p><b>Sale cancelled:</b> {money(sale.salePrice)} · {sale.voidReason} <small>By {sale.voidedBy?.name || "Owner"} · {date(sale.voidedAt)}</small></p>}
        {sale.downPaymentVoid?.voidedAt && <p><b>Down payment voided:</b> {money(sale.downPaymentVoid.amount)} · {sale.downPaymentVoid.reason} <small>By {sale.downPaymentVoid.voidedBy?.name || "Owner"} · {date(sale.downPaymentVoid.voidedAt)}</small></p>}
        {(sale.payments || []).filter((payment) => payment.voidedAt).map((payment) => <p key={payment._id}><b>Payment {payment.receiptNumber || ""} voided:</b> {money(payment.amount)} · {payment.voidReason} <small>By {payment.voidedBy?.name || "Owner"} · {date(payment.voidedAt)}</small></p>)}
      </article>)}</div>}
  </section>;
}
