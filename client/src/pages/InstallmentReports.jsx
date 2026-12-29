
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config";
import {
  getCar,
  getCarName,
  getInstallmentRows,
  getPaymentStatus as getSchedulePaymentStatus
} from "../utils/installments";

const API = API_BASE_URL;

function InstallmentReports() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [editingSale, setEditingSale] = useState(null);
  const [editSalePrice, setEditSalePrice] = useState("");
  const [editDownPayment, setEditDownPayment] = useState("");
  const [editSchedule, setEditSchedule] = useState([]);
  const [editMessage, setEditMessage] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const money = (amount) =>
    Number(amount || 0).toLocaleString("en-PK");

  function getPaid(sale) {
    return (
      Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) +
      (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
      )
    );
  }

  function getRemaining(sale) {
    return Math.max(0, Number(sale.salePrice || 0) - getPaid(sale));
  }

  // Estimate next due date based on fully paid installments.
  function getNextDueDate(sale) {
    return getInstallmentRows(sale).find((row) => row.outstanding > 0)?.dueDate || null;
  }

  function getPaymentStatus(sale) {
    return getSchedulePaymentStatus(sale);
  }

  function openScheduleEditor(sale) {
    setEditingSale(sale);
    setEditSalePrice(String(sale.salePrice));
    setEditDownPayment(String(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment));
    setEditSchedule(getInstallmentRows(sale).filter((row) => row.outstanding > 0).map((row) => ({ amount: String(row.outstanding), dueDate: new Date(row.dueDate).toISOString().slice(0, 10) })));
    setEditMessage("");
  }

  async function saveScheduleEdit(event) {
    event.preventDefault();
    if (!editingSale) return;
    const price = Number(editSalePrice);
    const down = Number(editDownPayment);
    const collectedInstallments = (editingSale.payments || []).filter((payment) => !payment.voidedAt).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const expected = Math.max(0, Number((price - down - collectedInstallments).toFixed(2)));
    const schedule = editSchedule.map((row) => ({ amount: Number(row.amount), dueDate: row.dueDate }));
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(down) || down < 0 || down > price) { setEditMessage("Enter a valid sale price and down payment."); return; }
    if (schedule.some((row) => !Number.isFinite(row.amount) || row.amount <= 0 || !row.dueDate) || Math.abs(schedule.reduce((sum, row) => sum + row.amount, 0) - expected) > 0.01) { setEditMessage(`Installment amounts must total the remaining balance of Rs. ${money(expected)}.`); return; }
    for (let index = 1; index < schedule.length; index++) if (schedule[index].dueDate < schedule[index - 1].dueDate) { setEditMessage("Installment dates must be in date order."); return; }
    setSavingEdit(true);
    try {
      const response = await fetch(`${API}/sales/${editingSale._id}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify({ salePrice: price, downPayment: down, installmentSchedule: schedule }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update installment plan.");
      setSales((rows) => rows.map((row) => row._id === data._id ? data : row));
      setEditingSale(null);
    } catch (saveError) { setEditMessage(saveError.message || "Unable to update installment plan."); }
    finally { setSavingEdit(false); }
  }

  useEffect(() => {
    async function fetchSales() {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please login as owner first");
        }

        const response = await fetch(`${API}/sales`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load reports");
        }

        setSales(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchSales();
  }, []);

  const totalSales = sales.reduce(
    (total, sale) => total + Number(sale.salePrice || 0),
    0
  );

  const totalReceived = sales.reduce(
    (total, sale) => total + getPaid(sale),
    0
  );

  const totalPending = sales.reduce(
    (total, sale) => total + getRemaining(sale),
    0
  );

  const overdueCount = sales.filter(
    (sale) => getPaymentStatus(sale) === "Overdue"
  ).length;

  const filteredSales = sales.filter((sale) => {
    const customerName = sale.customer?.name || "";
    const customerPhone = sale.customer?.phone || "";
    const customerEmail = sale.customer?.email || "";

    const carName = `${getCarName(sale)} ${getCar(sale)?.registration || getCar(sale)?.registrationNumber || ""}`;

    const matchesSearch =
      `${customerName} ${customerPhone} ${customerEmail} ${carName}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const remaining = getRemaining(sale);
    const status = getPaymentStatus(sale);

    const matchesFilter =
      filter === "All" ||
      (filter === "Pending" && remaining > 0) ||
      (filter === "Completed" && remaining === 0) ||
      (filter === "Overdue" && status === "Overdue");

    return matchesSearch && matchesFilter;
  });

  if (loading) {
    return (
      <div className="installment-reports-page">
        <h2>Loading reports...</h2>
      </div>
    );
  }

  return (
    <div className="installment-reports-page">

      <style>{`
        .installment-reports-page {
          background: #F5F6F8;
          min-height: 100vh;
          padding: 25px;
          color: #1E293B;
        }

        .reports-header {
          background: linear-gradient(120deg, #FFFFFF, #EAF2FF);
          border-left: 5px solid #2563EB;
          padding: 25px;
          border-radius: 12px;
          margin-bottom: 22px;
          box-shadow: 0 3px 12px rgba(30,41,59,0.06);
        }

        .reports-header h1 {
          margin: 0 0 8px;
          color: #1E293B;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .reports-header p {
          color: #64748B;
          margin: 5px 0;
        }

        .reports-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }

        .report-stat {
          background: #FFFFFF;
          padding: 22px;
          border-radius: 12px;
          border-top: 4px solid #2563EB;
          box-shadow: 0 3px 12px rgba(30,41,59,0.06);
          transition: 0.2s;
          min-width: 0;
        }

        .report-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 7px 18px rgba(30,41,59,0.10);
        }

        .report-stat:nth-child(2) {
          border-top-color: #0D9488;
        }

        .report-stat:nth-child(3) {
          border-top-color: #F59E0B;
        }

        .report-stat:nth-child(4) {
          border-top-color: #DC2626;
        }

        .report-stat h2 {
          font-size: 23px;
          color: #1E293B;
          margin: 0 0 8px;
          overflow-wrap: anywhere;
        }

        .report-stat p {
          color: #64748B;
          margin: 0;
          font-weight: 600;
        }

        .reports-search-box {
          background: #FFFFFF;
          padding: 22px;
          border-radius: 12px;
          margin-bottom: 22px;
          box-shadow: 0 3px 12px rgba(30,41,59,0.05);
        }

        .reports-search-box h2 {
          margin: 0 0 15px;
          color: #1E293B;
          font-size: 19px;
        }

        .reports-controls {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .reports-controls input,
        .reports-controls select {
          padding: 12px 14px;
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          font-size: 14px;
          outline: none;
          background: #FFFFFF;
          color: #1E293B;
        }

        .reports-controls input {
          flex: 1;
          min-width: 220px;
        }

        .reports-controls select {
          min-width: 190px;
        }

        .reports-controls input:focus,
        .reports-controls select:focus {
          border-color: #2563EB;
          box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
        }

        .reports-list-heading {
          color: #1E293B;
          margin: 25px 0 15px;
          font-size: 21px;
        }

        .report-customer-card {
          background: #FFFFFF;
          padding: 22px;
          border-radius: 12px;
          margin-bottom: 18px;
          border: 1px solid #E2E8F0;
          box-shadow: 0 3px 12px rgba(30,41,59,0.05);
          transition: 0.2s;
        }

        .report-customer-card:hover {
          box-shadow: 0 6px 18px rgba(30,41,59,0.09);
          transform: translateY(-2px);
        }

        .report-customer-card h3 {
          color: #2563EB;
          font-size: 19px;
          margin: 0 0 15px;
        }

        .report-customer-card p {
          color: #475569;
          margin: 9px 0;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .report-customer-card strong {
          color: #1E293B;
        }

        .report-status {
          display: inline-block;
          padding: 5px 11px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 700;
        }

        .status-completed {
          background: #DCFCE7;
          color: #166534;
        }

        .status-overdue {
          background: #FEE2E2;
          color: #B91C1C;
        }

        .status-due-today {
          background: #FEF3C7;
          color: #92400E;
        }

        .status-upcoming {
          background: #DBEAFE;
          color: #1D4ED8;
        }

        .status-unavailable {
          background: #E2E8F0;
          color: #475569;
        }

        .reports-error {
          background: #FEF2F2;
          color: #B91C1C;
          border: 1px solid #FECACA;
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 18px;
        }

        .reports-empty {
          background: #FFFFFF;
          padding: 25px;
          border-radius: 10px;
          text-align: center;
          color: #64748B;
        }

        @media (max-width: 900px) {
          .reports-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .installment-reports-page {
            padding: 12px;
          }

          .reports-header {
            padding: 18px;
          }

          .reports-header h1 {
            font-size: 23px;
          }

          .reports-stats {
            grid-template-columns: 1fr;
          }

          .report-stat {
            padding: 18px;
          }

          .reports-controls {
            flex-direction: column;
          }

          .reports-controls input,
          .reports-controls select {
            width: 100%;
            box-sizing: border-box;
            min-width: 0;
          }

          .report-customer-card {
            padding: 16px;
          }
        }
      `}</style>

      {editingSale && <div className="installment-edit-backdrop"><form className="installment-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="installment-edit-title" onSubmit={saveScheduleEdit}>
        <h2 id="installment-edit-title">Edit installment plan</h2>
        <p>{getCarName(editingSale)} · {editingSale.customer?.name || "Customer"}</p>
        <label>Sale price (Rs.)<input type="number" min="1" step="1" value={editSalePrice} onChange={(event) => setEditSalePrice(event.target.value)} required /></label>
        <label>Down payment (Rs.)<input type="number" min="0" step="1" value={editDownPayment} onChange={(event) => setEditDownPayment(event.target.value)} required /></label>
        <div className="installment-edit-list-heading"><strong>Remaining installments ({editSchedule.length})</strong><button type="button" onClick={() => setEditSchedule((rows) => [...rows, { amount: "", dueDate: "" }])}>Add installment</button></div>
        {editSchedule.map((row, index) => <div className="installment-edit-row" key={`edit-${index}`}>
          <label>Installment {index + 1} amount<input type="number" min="0.01" step="0.01" value={row.amount} onChange={(event) => setEditSchedule((rows) => rows.map((item, i) => i === index ? { ...item, amount: event.target.value } : item))} required /></label>
          <label>Due date<input type="date" value={row.dueDate} onChange={(event) => setEditSchedule((rows) => rows.map((item, i) => i === index ? { ...item, dueDate: event.target.value } : item))} required /></label>
          <button type="button" className="installment-remove-button" onClick={() => setEditSchedule((rows) => rows.filter((_, i) => i !== index))}>Remove</button>
        </div>)}
        {editMessage && <p className="installment-edit-error" role="alert">{editMessage}</p>}
        <p className="installment-edit-note">Payments and receipts already recorded stay in the customer history.</p>
        <div className="installment-edit-actions"><button type="button" onClick={() => setEditingSale(null)}>Cancel</button><button type="submit" disabled={savingEdit}>{savingEdit ? "Saving…" : "Save installment plan"}</button></div>
      </form></div>}

      <div className="reports-header">
        <h1>NEW BILAL MOTORS</h1>
        <h2>Installment Reports</h2>
        <p>Sales, received payments and pending balances.</p>
      </div>

      {error && (
        <div className="reports-error">{error}</div>
      )}

      <div className="reports-stats">
        <div className="report-stat">
          <h2>Rs. {money(totalSales)}</h2>
          <p>Total Sales</p>
        </div>

        <div className="report-stat">
          <h2>Rs. {money(totalReceived)}</h2>
          <p>Total Received</p>
        </div>

        <div className="report-stat">
          <h2>Rs. {money(totalPending)}</h2>
          <p>Total Pending</p>
        </div>

        <div className="report-stat">
          <h2>{overdueCount}</h2>
          <p>Overdue Sales</p>
        </div>
      </div>

      <div className="reports-search-box">
        <h2>Search Sales</h2>

        <div className="reports-controls">
          <input
            id="reportSearch"
            name="reportSearch"
            type="search"
            placeholder="Search customer, phone, email or car..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            id="reportFilter"
            name="reportFilter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="All">All Sales</option>
            <option value="Pending">Pending Payments</option>
            <option value="Completed">Completed Payments</option>
            <option value="Overdue">Overdue Payments</option>
          </select>
        </div>
      </div>

      <h2 className="reports-list-heading">
        Customer Payment Details ({filteredSales.length})
      </h2>

      {error ? (
        <div className="reports-empty">
          Unable to load payment reports.
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="reports-empty">
          No matching sales found.
        </div>
      ) : (
        filteredSales.map((sale) => {
          const remaining = getRemaining(sale);
          const nextDueDate = getNextDueDate(sale);
          const status = getPaymentStatus(sale);
          const schedule = getInstallmentRows(sale);

          const customerType =
            sale.customer?.accountType || "registered";

          const statusClass = {
            "Fully Paid": "status-completed",
            Overdue: "status-overdue",
            "Due Today": "status-due-today",
            Upcoming: "status-upcoming",
            "Date unavailable": "status-unavailable"
          }[status] || "status-unavailable";

          return (
            <div className="report-customer-card" key={sale._id}>
              <h3>
                {getCarName(sale)}
              </h3>

              <p>
                <strong>Customer:</strong>{" "}
                {sale.customer?.name || "Unknown"}
              </p>

              <p>
                <strong>Customer Type:</strong>{" "}
                {customerType === "walk-in"
                  ? "Walk-in Customer"
                  : "Registered Customer"}
              </p>

              <p>
                <strong>Mobile Number:</strong>{" "}
                {sale.customer?.phone || "Not provided"}
              </p>

              <p>
                <strong>Email:</strong>{" "}
                {sale.customer?.email || "No email account"}
              </p>

              <p>
                <strong>Address:</strong>{" "}
                {sale.customer?.address || "Not provided"}
              </p>

              <hr />

              <p>
                <strong>Sale Price:</strong> Rs. {money(sale.salePrice)}
              </p>

              <p>
                <strong>Down Payment:</strong> Rs. {money(sale.downPayment)}
              </p>

              <p>
                <strong>Total Received:</strong> Rs. {money(getPaid(sale))}
              </p>

              <p>
                <strong>Pending Balance:</strong>{" "}
                Rs. {money(remaining)}
              </p>

              <p>
                <strong>Number of Installments:</strong>{" "}
                {schedule.length || "Paid upfront"}
              </p>

              {schedule.length > 0 && (
              <div className="report-schedule">
                <strong>Installment plan:</strong>
                <ul>
                  {schedule.map((item) => (
                    <li key={item.number}>
                      #{item.number}: Rs. {money(item.amount)} — {item.dueDate.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}
                    </li>
                  ))}
                </ul>
              </div>
              )}

              <p>
                <strong>Payment Status:</strong>{" "}
                <span className={`report-status ${statusClass}`}>
                  {status}
                </span>
              </p>

              <p>
                <strong>Next Due Date:</strong>{" "}
                {nextDueDate
                  ? nextDueDate.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })
                  : "No pending installments"}
              </p>

              <p>
                <strong>First Due Date:</strong>{" "}
                {schedule[0]?.dueDate.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" }) || "Not available"}
              </p>
              <button className="report-edit-plan-button" type="button" onClick={() => openScheduleEditor(sale)}>Edit down payment / installment plan</button>
            </div>
          );
        })
      )}
    </div>
  );
}

export default InstallmentReports;
