import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../config";

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;
export default function Reports() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch(`${API_BASE_URL}/dashboard/stats`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }).then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message || "Unable to load reports"); setStats(data); }).catch((loadError) => setError(loadError.message)); }, []);
  const metrics = stats ? [["Total cars", stats.totalCars], ["Available cars", stats.availableCars], ["Sold cars", stats.soldCars], ["Customers", stats.totalCustomers], ["Revenue received this month", money(stats.collectedThisMonth)], ["Booked profit / loss", money(stats.totalProfit)], ["Outstanding balance", money(stats.totalReceivable)], ["Overdue amount", money(stats.overdueAmount)]] : [];
  return <main className="owner-settings-page"><span className="bm-public-eyebrow">OWNER OFFICE</span><h1>Business reports</h1><p>Inventory, sales, collection, profit and outstanding balances.</p>{error && <p role="alert">{error}</p>}{!stats && !error ? <p>Loading reports…</p> : <section className="owner-report-grid">{metrics.map(([label,value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>}<nav className="owner-report-links"><Link to="/installment-reports">Installment reports</Link><Link to="/payment-statements">Payment statements</Link><Link to="/financial-audit">Financial audit history</Link></nav></main>;
}
