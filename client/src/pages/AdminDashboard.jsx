import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL, BUSINESS } from "../config";
import { getActiveUser, clearSession } from "../utils/auth";
import "./AdminDashboard.css";

function AdminDashboard() {
  const navigate = useNavigate();
  const user = getActiveUser();

  const [stats, setStats] = useState({
    totalCars: 0,
    totalCustomers: 0,
    availableCars: 0,
    soldInventoryCars: 0,
    totalSales: 0,
    totalRevenue: 0,
    soldCars: 0,
    stockCost: 0,
    stockAskingValue: 0,
    collectedThisMonth: 0,
    totalReceivable: 0,
    totalProfit: 0,
    collectedProfit: 0,
    overdueInstallments: 0,
    overdueAmount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [securityMessage, setSecurityMessage] = useState("");
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });

  const money = (amount) =>
    `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;

  async function changeOwnerPassword(event) {
    event.preventDefault();
    setSecurityMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/auth/owner/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: JSON.stringify(passwords)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to change password");
      localStorage.setItem("token", data.token);
      setPasswords({ currentPassword: "", newPassword: "" });
      setSecurityMessage("Password changed successfully.");
    } catch (changeError) { setSecurityMessage(changeError.message || "Unable to change password"); }
  }

  useEffect(() => {
    async function fetchStats() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(`${API_BASE_URL}/dashboard/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // Session expire ho gaya: dobara login karwayein
        if (response.status === 401) {
          clearSession();
          navigate("/login", { replace: true, state: { from: "/admin" } });
          return;
        }

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load statistics");
        }

        setStats(data);
        setError("");
      } catch (err) {
        console.error("Dashboard Error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    if (user?.role === "owner") {
      fetchStats();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user || user.role !== "owner") {
    return (
      <div className="dashboard-denied">
        <h2>Access Denied</h2>
        <p>Only the owner can access this dashboard.</p>
        <button onClick={() => navigate("/login")}>Go to Login</button>
      </div>
    );
  }

  const hasOverdue = Number(stats.overdueInstallments) > 0;
  const inventoryStatusTotal = Number(stats.availableCars || 0) + Number(stats.soldInventoryCars || 0) + Number(stats.reservedCars || 0);
  const stockAvailablePercent = inventoryStatusTotal ? Math.round((stats.availableCars / inventoryStatusTotal) * 100) : 0;
  const stockSoldPercent = inventoryStatusTotal ? Math.round((stats.soldInventoryCars / inventoryStatusTotal) * 100) : 0;
  const statusTotal = (stats.salesByStatus?.sold || 0) + (stats.salesByStatus?.available || 0) + (stats.salesByStatus?.reserved || 0);
  const soldPercent = statusTotal ? Math.round((stats.salesByStatus?.sold || 0) / statusTotal * 100) : 0;
  const availablePercent = statusTotal ? Math.round((stats.salesByStatus?.available || 0) / statusTotal * 100) : 0;
  const statusDonutStyle = statusTotal ? { "--sold-end": `${soldPercent}%`, "--available-end": `${soldPercent + availablePercent}%` } : { background: "#e5eaf1" };

  return (
    <div className="admin-dashboard">
      <div className="dashboard-workspace">
        <header className="dashboard-topbar">
          <div><span className="dashboard-kicker">NEW BILAL MOTORS</span><h1>Admin Dashboard</h1><p>Welcome back, {user.name || BUSINESS.owner}</p></div>
          <span className="dashboard-owner-pill"><span>{(user.name || BUSINESS.owner).trim().charAt(0).toUpperCase()}</span>{user.name || BUSINESS.owner}</span>
        </header>

        {error && <p className="dashboard-error" role="alert">{error}</p>}

        <section className="dashboard-overview" aria-label="Business overview">
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/inventory")}><span className="dashboard-stat-icon blue">▣</span><span className="dashboard-stat-copy"><p>Total Cars</p><strong>{loading ? "…" : stats.totalCars}</strong><small>{loading ? "Loading" : `${stats.availableCars} available · ${stats.reservedCars} reserved · ${stats.soldInventoryCars || 0} sold`}</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/inventory?status=Reserved")}><span className="dashboard-stat-icon amber">▣</span><span className="dashboard-stat-copy"><p>Reserved Cars</p><strong>{loading ? "…" : stats.reservedCars}</strong><small>View reserved inventory</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/customers")}><span className="dashboard-stat-icon violet">♙</span><span className="dashboard-stat-copy"><p>Total Customers</p><strong>{loading ? "…" : stats.totalCustomers}</strong><small>Open customer management</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/receipt-history?period=this-month")}><span className="dashboard-stat-icon green">↗</span><span className="dashboard-stat-copy"><p>Collected This Month</p><strong>{loading ? "…" : money(stats.collectedThisMonth)}</strong><small>Payment history · this month</small></span></button>
          <button type="button" className={`dashboard-stat dashboard-stat-button${hasOverdue ? " has-alert" : ""}`} onClick={() => navigate("/installment-due-tracker?status=Overdue")}><span className="dashboard-stat-icon amber">◷</span><span className="dashboard-stat-copy"><p>Overdue Installments</p><strong>{loading ? "…" : stats.overdueInstallments}</strong><small>{loading ? "Loading" : money(stats.overdueAmount) + " outstanding · View overdue"}</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/sales")}><span className="dashboard-stat-icon blue">↗</span><span className="dashboard-stat-copy"><p>Total Sales</p><strong>{loading ? "…" : stats.totalSales}</strong><small>Open sales management</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/receipt-history")}><span className="dashboard-stat-icon green">₨</span><span className="dashboard-stat-copy"><p>Total Revenue</p><strong>{loading ? "…" : money(stats.totalRevenue)}</strong><small>Payment history · all receipts</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/payment-statements?filter=outstanding")}><span className="dashboard-stat-icon blue">◷</span><span className="dashboard-stat-copy"><p>Pending Installments</p><strong>{loading ? "…" : money(stats.pendingInstallments)}</strong><small>Customer balances · View pending</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/enquiries?filter=open")}><span className="dashboard-stat-icon violet">✉</span><span className="dashboard-stat-copy"><p>Customer Enquiries</p><strong>{loading ? "…" : stats.enquiryCount || 0}</strong><small>Open enquiries · Review</small></span></button>
          <button type="button" className="dashboard-stat dashboard-stat-button" onClick={() => navigate("/purchase-requests?status=Pending")}><span className="dashboard-stat-icon amber">▣</span><span className="dashboard-stat-copy"><p>Purchase Requests</p><strong>{loading ? "…" : stats.pendingPurchaseRequests || 0}</strong><small>Pending requests · Review</small></span></button>
        </section>

        <section className="dashboard-middle-grid">
          <article className="dashboard-panel dashboard-stock-panel">
            <div className="dashboard-panel-heading"><div><span className="dashboard-kicker">INVENTORY</span><h2>Car status</h2></div><button type="button" onClick={() => navigate("/inventory")}>View inventory ↗</button></div>
            <div className="dashboard-stock-content">
              <div className="dashboard-donut" style={{ "--available": `${stockAvailablePercent}%`, "--sold-end": `${stockAvailablePercent + stockSoldPercent}%` }}><div><strong>{loading ? "…" : stats.totalCars}</strong><span>Total cars</span></div></div>
              <div className="dashboard-stock-legend"><p><i className="available-dot" />Available <strong>{loading ? "…" : stats.availableCars}</strong></p><p><i className="sold-dot" />Sold <strong>{loading ? "…" : stats.soldInventoryCars || 0}</strong></p><p><i className="reserved-dot" />Reserved <strong>{loading ? "…" : stats.reservedCars}</strong></p></div>
            </div>
          </article>

          <article className="dashboard-panel dashboard-quick-panel">
            <div className="dashboard-panel-heading"><div><span className="dashboard-kicker">SHORTCUTS</span><h2>Quick actions</h2></div></div>
            <button className="quick-primary" onClick={() => navigate("/add-car")}>＋ <span>Add New Car</span><b>↗</b></button>
            <button onClick={() => navigate("/sales")}>↗ <span>Record or view sales</span><b>↗</b></button>
            <button onClick={() => navigate("/customers")}>♙ <span>Manage customers</span><b>↗</b></button>
            <button onClick={() => navigate("/installment-due-tracker")}>◷ <span>Check follow ups</span><b>↗</b></button>
            <button onClick={() => navigate("/enquiries")}>✉ <span>Review enquiries</span><b>{stats.enquiryCount || 0}</b></button>
            <button onClick={() => navigate("/purchase-requests")}>▣ <span>Purchase requests</span><b>{stats.pendingPurchaseRequests || 0}</b></button>
            <button onClick={() => navigate("/reports")}>▤ <span>Open reports</span><b>↗</b></button>
          </article>
        </section>

        <section className="dashboard-insights-grid">
          <article className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-kicker">SALES MIX</span><h2>Sales by status</h2></div><button type="button" onClick={() => navigate("/inventory")}>Inventory ↗</button></div>
            <div className="dashboard-status-visual"><div className="dashboard-status-donut" style={statusDonutStyle}><strong>{soldPercent}%</strong></div><div className="dashboard-stock-legend"><p><i className="sold-dot" />Sold <strong>{stats.salesByStatus?.sold || 0}</strong></p><p><i className="available-dot" />Available <strong>{stats.salesByStatus?.available || 0}</strong></p><p><i className="reserved-dot" />Reserved <strong>{stats.salesByStatus?.reserved || 0}</strong></p></div></div>
          </article>
          <article className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-kicker">MOST SOLD</span><h2>Top selling cars</h2></div><button type="button" onClick={() => navigate("/reports")}>Reports ↗</button></div>
            <ul className="dashboard-ranking-list">{(stats.topSellingCars || []).map((car) => <li key={car.id}><strong>{car.name}</strong><span>{car.sales} {car.sales === 1 ? "sale" : "sales"}</span></li>)}</ul>{!loading && !stats.topSellingCars?.length && <p className="dashboard-empty-note">Sales will appear here when recorded.</p>}
          </article>
          <article className="dashboard-panel"><div className="dashboard-panel-heading"><div><span className="dashboard-kicker">LOYAL CUSTOMERS</span><h2>Top customers</h2></div><button type="button" onClick={() => navigate("/customers")}>Customers ↗</button></div>
            <ul className="dashboard-ranking-list">{(stats.topCustomers || []).map((customer) => <li key={customer.id}><strong>{customer.name}</strong><span>{customer.sales} {customer.sales === 1 ? "sale" : "sales"}</span></li>)}</ul>{!loading && !stats.topCustomers?.length && <p className="dashboard-empty-note">Customer sales will appear here.</p>}
          </article>
        </section>

        <section className="dashboard-money-section">
          <div className="dashboard-section-heading"><div><span className="dashboard-kicker">FINANCIAL SNAPSHOT</span><h2>Money overview</h2></div></div>
          <div className="dashboard-money-grid">
            <article><span>Still to collect</span><strong>{loading ? "…" : money(stats.totalReceivable)}</strong><small>Remaining installment balance</small></article>
            <article><span>Unsold stock cost</span><strong>{loading ? "…" : money(stats.stockCost)}</strong><small>Cost of available inventory</small></article>
            <article><span>Unsold asking value</span><strong>{loading ? "…" : money(stats.stockAskingValue)}</strong><small>Listed value of available stock</small></article>
            <article><span>Booked profit / loss</span><strong className={Number(stats.totalProfit) < 0 ? "loss-text" : "profit-text"}>{loading ? "…" : money(stats.totalProfit)}</strong><small>Full sale value minus vehicle cost</small></article>
            <article><span>Cash profit to date</span><strong className={Number(stats.collectedProfit) < 0 ? "loss-text" : "profit-text"}>{loading ? "…" : money(stats.collectedProfit)}</strong><small>Collected payments minus vehicle cost</small></article>
          </div>
        </section>

        <section className="dashboard-activity-section">
          <article className="dashboard-panel">
            <div className="dashboard-panel-heading"><div><span className="dashboard-kicker">LAST SIX MONTHS</span><h2>Sales and profit</h2></div></div>
            <div className="dashboard-chart">{(stats.monthlyPerformance || []).map((month) => {
              const maxValue = Math.max(1, ...(stats.monthlyPerformance || []).flatMap((item) => [Math.abs(item.sales), Math.abs(item.profit)]));
              return <div className="dashboard-chart-month" key={month.key}><div className="dashboard-chart-bars"><span title={"Sales " + money(month.sales)} style={{ height: Math.max(3, Math.abs(month.sales) / maxValue * 100) + "%" }} /><span title={"Profit " + money(month.profit)} className="profit-bar" style={{ height: Math.max(3, Math.abs(month.profit) / maxValue * 100) + "%" }} /></div><small>{month.label}</small></div>;
            })}</div>
            <p className="dashboard-chart-legend"><span>Sales</span><span>Profit</span></p>
          </article>
          <article className="dashboard-panel">
            <div className="dashboard-panel-heading"><div><span className="dashboard-kicker">LATEST UPDATES</span><h2>Recent activities</h2></div></div>
            <ul className="dashboard-activity-list">{(stats.recentActivities || []).map((activity, index) => <li key={activity.date + index}><strong>{activity.title}</strong><time>{new Date(activity.date).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</time></li>)}</ul>
            {!(stats.recentActivities || []).length && <p>No recent activity yet.</p>}
          </article>
        </section>

        <details className="dashboard-security-settings"><summary>Security settings · Change owner password</summary>
          <form onSubmit={changeOwnerPassword}>
            <label>Current password<input type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords((value) => ({ ...value, currentPassword: event.target.value }))} required /></label>
            <label>New password (12+ characters)<input type="password" minLength={12} autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords((value) => ({ ...value, newPassword: event.target.value }))} required /></label>
            <button type="submit">Change password</button>
          </form>
          {securityMessage && <p role="status">{securityMessage}</p>}
        </details>

        <section className="dashboard-business-strip" aria-label="Dealership contact details">
          <div className="dashboard-business-brand"><span aria-hidden="true">🤝</span><div><strong>NEW BILAL MOTORS</strong><small>Your trusted partner for quality cars.</small></div><img src="/template109/banner-image-1-1920x500.jpg" alt="Vehicle on the road" /></div>
          <button type="button" onClick={() => navigate("/inventory")}>View inventory <span aria-hidden="true">↗</span></button>
          <div className="dashboard-business-contact"><span>⌖ {BUSINESS.address}</span><a href={`tel:${BUSINESS.phoneLocal}`}>☎ {BUSINESS.phoneDisplay}</a><strong>◉ {BUSINESS.owner} (Owner)</strong></div>
        </section>

      </div>
    </div>
  );
}

export default AdminDashboard;
