import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../config";

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;
const date = (value) => value ? new Date(value).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function PurchaseRequests() {
  const [searchParams] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [replyDrafts, setReplyDrafts] = useState({});
  const [conversionRequest, setConversionRequest] = useState(null);
  const [conversionForm, setConversionForm] = useState({ salePrice: "", downPayment: "", duration: "12" });
  const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
  useEffect(() => {
    axios.get(`${API_BASE_URL}/purchase-requests`, { headers }).then(({ data }) => setRequests(Array.isArray(data) ? data : [])).catch((err) => setError(err.response?.data?.message || "Unable to load requests.")).finally(() => setLoading(false));
  }, []);
  const act = async (request, action) => {
    setBusyId(request._id); setError(""); setNotice("");
    try {
      const response = action === "convert"
        ? await axios.post(`${API_BASE_URL}/purchase-requests/${request._id}/convert`, {}, { headers })
        : await axios.patch(`${API_BASE_URL}/purchase-requests/${request._id}`, { status: action, ownerNote: request.ownerNote || "" }, { headers });
      const updated = action === "convert" ? response.data.request : response.data;
      setRequests((rows) => rows.map((row) => row._id === request._id ? { ...row, ...updated, car: row.car, customer: row.customer, sale: response.data.sale || row.sale } : row));
      setNotice(action === "convert" ? "Approved request converted into a sale; the car is now sold." : `Request ${action.toLowerCase()}.`);
    } catch (err) { setError(err.response?.data?.message || "Unable to update request."); }
    finally { setBusyId(""); }
  };
  const sendReply = async (request) => {
    const ownerNote = String(replyDrafts[request._id] ?? request.ownerNote ?? "").trim();
    if (!ownerNote) return;
    setBusyId(request._id); setError(""); setNotice("");
    try {
      const { data } = await axios.patch(`${API_BASE_URL}/purchase-requests/${request._id}/reply`, { ownerNote }, { headers });
      setRequests((rows) => rows.map((row) => row._id === request._id ? { ...row, ...data, car: row.car, customer: row.customer } : row));
      setReplyDrafts((drafts) => ({ ...drafts, [request._id]: ownerNote }));
      setNotice("Reply sent. The customer can see it in their account.");
    } catch (err) { setError(err.response?.data?.message || "Unable to send reply."); }
    finally { setBusyId(""); }
  };
  const startConversion = (request) => {
    setError("");
    setConversionRequest(request);
    setConversionForm({ salePrice: String(request.salePrice || ""), downPayment: String(request.proposedDownPayment || ""), duration: String(request.preferredDurationMonths || 12) });
  };
  const submitConversion = async (event) => {
    event.preventDefault();
    if (!conversionRequest) return;
    const salePrice = Number(conversionForm.salePrice);
    const downPayment = conversionRequest.paymentType === "Cash" ? salePrice : Number(conversionForm.downPayment);
    const duration = Number(conversionForm.duration);
    if (!Number.isFinite(salePrice) || salePrice <= 0 || !Number.isFinite(downPayment) || downPayment < 0 || downPayment > salePrice || (conversionRequest.paymentType === "Installments" && (downPayment >= salePrice || !Number.isInteger(duration) || duration < 1 || duration > 60))) {
      setError("Enter a valid final selling price and payment plan before recording the sale.");
      return;
    }
    setBusyId(conversionRequest._id); setError(""); setNotice("");
    try {
      const response = await axios.post(`${API_BASE_URL}/purchase-requests/${conversionRequest._id}/convert`, { salePrice, downPayment, preferredDurationMonths: duration }, { headers });
      const updated = response.data.request;
      setRequests((rows) => rows.map((row) => row._id === conversionRequest._id ? { ...row, ...updated, car: row.car, customer: row.customer, sale: response.data.sale || row.sale } : row));
      setNotice(`Sale recorded at ${money(salePrice)}. The car is now marked sold.`);
      setConversionRequest(null);
    } catch (err) { setError(err.response?.data?.message || "Unable to record sale."); }
    finally { setBusyId(""); }
  };
  const visibleRequests = searchParams.get("status") === "Pending" ? requests.filter((request) => request.status === "Pending") : requests;
  return <main className="purchase-requests-page"><header><span className="dashboard-kicker">CUSTOMER SALES</span><h1>Purchase Requests</h1><p>Review customer offers. Approving a request keeps the car available; converting it creates the sale.</p>{searchParams.get("status") === "Pending" && <p>Showing pending requests ({visibleRequests.length}).</p>}</header>{notice && <p className="sales-inline-notice" role="status">{notice}</p>}{error && <p className="dashboard-error" role="alert">{error}</p>}{loading ? <p>Loading requests…</p> : visibleRequests.length ? <div className="purchase-request-list">{visibleRequests.map((request) => {
    const car = request.car || {};
    const customer = request.customer || {};
    return <article key={request._id}>
      <header><div><span className={`purchase-request-status status-${request.status.toLowerCase()}`}>{request.status}</span><h2>{car.company} {car.model} · {car.year}</h2></div><small>Request date: {date(request.createdAt)}</small></header>
      <div className="purchase-request-details"><p><strong>Customer:</strong> {customer.name || "Unknown"}</p><p><strong>Mobile:</strong> {customer.phone ? <a href={`tel:${customer.phone}`}>{customer.phone}</a> : "Not provided"}</p><p><strong>Payment preference:</strong> {request.paymentType}</p><p><strong>Asking price:</strong> {money(request.askingPrice || car.askingPrice || request.salePrice)}</p>{request.paymentType === "Installments" && <><p><strong>Proposed down payment:</strong> {money(request.proposedDownPayment)}</p><p><strong>Preferred duration:</strong> {request.preferredDurationMonths} months</p></>}{request.customerMessage && <p className="purchase-request-message"><strong>Customer offer / message:</strong> {request.customerMessage}</p>}</div>
      <label className="purchase-request-reply">Reply to customer<textarea rows="3" maxLength={1000} value={replyDrafts[request._id] ?? request.ownerNote ?? ""} onChange={(event) => setReplyDrafts((drafts) => ({ ...drafts, [request._id]: event.target.value }))} placeholder="Your reply will appear in the customer's account." /></label>
      <button type="button" className="purchase-request-reply-button" onClick={() => sendReply(request)} disabled={busyId === request._id || !String(replyDrafts[request._id] ?? request.ownerNote ?? "").trim()}>{busyId === request._id ? "Sending…" : "Send reply"}</button>
      {customer.phone && <p><a href={`https://wa.me/${String(customer.phone).replace(/\D/g, "")}?text=${encodeURIComponent(`Assalam o Alaikum ${customer.name || ""}, regarding your car purchase request to NEW BILAL MOTORS.`)}`} target="_blank" rel="noreferrer">WhatsApp customer ↗</a></p>}
      <div className="purchase-request-actions">{request.status === "Pending" && <><button className="approve" type="button" onClick={() => act(request, "Approved")} disabled={busyId === request._id}>Approve request</button><button className="reject" type="button" onClick={() => act(request, "Rejected")} disabled={busyId === request._id}>Reject</button></>}{request.status === "Approved" && <><button className="record-sale" type="button" onClick={() => startConversion(request)} disabled={busyId === request._id}>Record completed sale</button><button className="reject" type="button" onClick={() => act(request, "Rejected")} disabled={busyId === request._id}>Reject</button></>}{request.status === "Converted" && request.sale && <Link to="/sales">View recorded sale</Link>}</div>
    </article>;
  })}</div> : <div className="my-account-empty">{searchParams.get("status") === "Pending" ? "No pending purchase requests." : "No purchase requests yet."}</div>}{conversionRequest && <div className="purchase-convert-backdrop" role="presentation"><form className="purchase-convert-dialog" onSubmit={submitConversion} role="dialog" aria-modal="true" aria-labelledby="purchase-convert-title"><button className="purchase-convert-close" type="button" onClick={() => setConversionRequest(null)} aria-label="Close">×</button><span className="dashboard-kicker">COMPLETE SALE</span><h2 id="purchase-convert-title">Confirm final selling price</h2><p>{conversionRequest.car?.company} {conversionRequest.car?.model} · {conversionRequest.car?.year}</p><label>Actual selling price (Rs.)<input type="number" min="1" step="1" value={conversionForm.salePrice} onChange={(event) => setConversionForm((form) => ({ ...form, salePrice: event.target.value }))} required /></label><p className="purchase-convert-plan">Payment method: <strong>{conversionRequest.paymentType}</strong></p>{conversionRequest.paymentType === "Installments" && <><label>Actual down payment (Rs.)<input type="number" min="0" step="1" value={conversionForm.downPayment} onChange={(event) => setConversionForm((form) => ({ ...form, downPayment: event.target.value }))} required /></label><label>Installment duration<select value={conversionForm.duration} onChange={(event) => setConversionForm((form) => ({ ...form, duration: event.target.value }))}>{[3,6,9,12,18,24,36,48,60].map((month) => <option key={month} value={month}>{month} months</option>)}</select></label></>}{conversionRequest.paymentType === "Cash" && <p>Cash payment will be recorded as the full final selling price.</p>}<div className="purchase-convert-actions"><button type="button" className="reject" onClick={() => setConversionRequest(null)}>Cancel</button><button type="submit" className="record-sale" disabled={busyId === conversionRequest._id}>{busyId === conversionRequest._id ? "Recording…" : "Confirm and record sale"}</button></div></form></div>}</main>;
}
