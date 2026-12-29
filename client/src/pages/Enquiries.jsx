import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../config";
const statuses = ["New", "Pending", "Responded", "Contacted", "Follow-up", "Converted", "Closed"];
export default function Enquiries() {
  const [searchParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try { const response = await fetch(`${API_BASE_URL}/enquiries`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Unable to load enquiries"); setRows(data); setError(""); }
    catch (loadError) { setError(loadError.message || "Unable to load enquiries"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function update(row, status) {
    try { const response = await fetch(`${API_BASE_URL}/enquiries/${row._id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify({ status, ownerNote: row.ownerNote || "" }) }); const data = await response.json(); if (!response.ok) throw new Error(data.message); setRows((items) => items.map((item) => item._id === row._id ? data : item)); }
    catch (updateError) { setError(updateError.message || "Unable to update enquiry"); }
  }
  async function remove(row) {
    if (!window.confirm(`Delete the enquiry from ${row.name}?`)) return;
    try { const response = await fetch(`${API_BASE_URL}/enquiries/${row._id}`, { method: "DELETE", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Unable to delete enquiry"); setRows((items) => items.filter((item) => item._id !== row._id)); }
    catch (deleteError) { setError(deleteError.message || "Unable to delete enquiry"); }
  }
  const visibleRows = searchParams.get("filter") === "open" ? rows.filter((row) => !["Converted", "Closed"].includes(row.status)) : rows;
  return <main className="enquiries-page"><h1>Customer enquiries</h1><p>Review contact requests, update their status, and reach customers by phone or WhatsApp.</p>{searchParams.get("filter") === "open" && <p>Open enquiries ({visibleRows.length})</p>}{error && <p role="alert">{error}</p>}{loading ? <p>Loading enquiries…</p> : visibleRows.length === 0 ? <p>{searchParams.get("filter") === "open" ? "No open enquiries." : "No enquiries received yet."}</p> : visibleRows.map((row) => <article key={row._id}><header><div><h2>{row.name}</h2><span>{row.phone}{row.email ? " · " + row.email : ""}</span></div><select aria-label={"Status for " + row.name} value={row.status} onChange={(event) => update(row, event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></header>{row.car && <strong>{row.car.company} {row.car.model} {row.car.year || ""}</strong>}<p>{row.message}</p><small>Received {new Date(row.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</small><div className="enquiry-actions"><a href={`tel:${row.phone}`}>Call customer</a><a href={`https://wa.me/${String(row.phone).replace(/\D/g, "")}?text=${encodeURIComponent("Assalam o Alaikum " + row.name + ", regarding your enquiry to NEW BILAL MOTORS.")}`} target="_blank" rel="noreferrer">WhatsApp customer ↗</a><button type="button" onClick={() => remove(row)}>Delete</button></div></article>)}</main>;
}
