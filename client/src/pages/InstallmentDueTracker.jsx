
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../config";
import {
  getCarName,
  getInstallmentRows,
  getLocalDateInputValue
} from "../utils/installments";

const API = API_BASE_URL;

function CustomerFollowUps() {
  const [searchParams] = useSearchParams();
  const [sales, setSales] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedSale, setSelectedSale] = useState(null);
  const [note, setNote] = useState("");
  const [followUpDate, setFollowUpDate] = useState(() => getLocalDateInputValue());

  const [search, setSearch] = useState("");
  const [dueFilter, setDueFilter] = useState(() => searchParams.get("status") === "Overdue" ? "Overdue" : "All");
  useEffect(() => { setDueFilter(searchParams.get("status") === "Overdue" ? "Overdue" : "All"); }, [searchParams]);
  const [followUpFilter, setFollowUpFilter] = useState("All");

  const token = localStorage.getItem("token");

  const config = {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };

  const money = (amount) =>
    Number(amount || 0).toLocaleString("en-PK");

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      if (!token) {
        throw new Error("Please login as owner first.");
      }

      const [salesResponse, followUpsResponse] = await Promise.all([
        axios.get(`${API}/sales`, config),
        axios.get(`${API}/follow-ups`, config)
      ]);

      setSales(Array.isArray(salesResponse.data) ? salesResponse.data : []);
      setFollowUps(
        Array.isArray(followUpsResponse.data) ? followUpsResponse.data : []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to load follow-ups."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const dueCustomers = useMemo(() => {
    return sales.flatMap((sale) => {
      const installments = getInstallmentRows(sale).filter(
        (item) => item.status === "Overdue" || item.status === "Due Today"
      );

      return installments.map((installment) => ({
        ...installment,
        sale,
        customerName: sale.customer?.name || "Walk-in Customer",
        phone: sale.customer?.phone || "",
        carName: getCarName(sale)
      }));
    });
  }, [sales]);

  const overdueRows = dueCustomers.filter(
    (item) => item.status === "Overdue"
  );

  const todayRows = dueCustomers.filter(
    (item) => item.status === "Due Today"
  );

  const filteredCustomers = dueCustomers.filter((item) => {
    const searchText = [
      item.customerName,
      item.phone,
      item.carName
    ].join(" ").toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    const matchesFilter =
      dueFilter === "All" || item.status === dueFilter;

    return matchesSearch && matchesFilter;
  });

  const filteredFollowUps = followUps.filter((item) => {
    const searchText = [
      item.customer?.name || "",
      item.customer?.phone || "",
      item.note || ""
    ].join(" ").toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    const matchesFilter =
      followUpFilter === "All" || item.status === followUpFilter;

    return matchesSearch && matchesFilter;
  });

  const saveFollowUp = async (e) => {
    e.preventDefault();

    try {
      await axios.post(
        `${API}/follow-ups`,
        {
          saleId: selectedSale._id,
          note,
          followUpDate
        },
        config
      );

      setMessage("Follow-up saved successfully!");
      setError("");
      setSelectedSale(null);
      setNote("");

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to save follow-up."
      );
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await axios.put(
        `${API}/follow-ups/${id}`,
        { status },
        config
      );

      setMessage("Follow-up status updated!");
      setError("");

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update status."
      );
    }
  };

  const deleteFollowUp = async (id) => {
    if (!window.confirm("Delete this follow-up record?")) return;
    try { await axios.delete(`${API}/follow-ups/${id}`, config); await loadData(); }
    catch (err) { setError(err.response?.data?.message || "Unable to delete follow-up."); }
  };

  function whatsappLink(phone) {
    const number = String(phone || "").replace(/\D/g, "");

    const formatted = number.startsWith("0")
      ? `92${number.slice(1)}`
      : number;

    return `https://wa.me/${formatted}`;
  }

  function formatDate(date) {
    return date
      ? new Date(date).toLocaleDateString("en-PK", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Karachi"
        })
      : "N/A";
  }

  if (loading) {
    return (
      <div className="followups-page">
        <h2>Loading follow-ups...</h2>
      </div>
    );
  }

  return (
    <div className="followups-page">

      <style>{`
        .followups-page {
          background: #F5F6F8;
          min-height: 100vh;
          padding: 25px;
          color: #1E293B;
        }

        .followups-header {
          background: linear-gradient(120deg, #FFFFFF, #EAF2FF);
          border-left: 5px solid #2563EB;
          padding: 25px;
          border-radius: 12px;
          margin-bottom: 22px;
          box-shadow: 0 3px 12px rgba(30,41,59,0.06);
        }

        .followups-header h1 {
          color: #1E293B;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: 1px;
          margin: 0 0 8px;
        }

        .followups-header h2 {
          color: #2563EB;
          margin: 0 0 8px;
          font-size: 20px;
        }

        .followups-header p {
          color: #64748B;
          margin: 5px 0;
        }

        .followups-message {
          padding: 13px 16px;
          border-radius: 8px;
          margin-bottom: 16px;
          font-weight: 600;
        }

        .followups-error {
          background: #FEF2F2;
          color: #B91C1C;
          border: 1px solid #FECACA;
        }

        .followups-success {
          background: #DCFCE7;
          color: #166534;
          border: 1px solid #BBF7D0;
        }

        .followups-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin: 22px 0;
        }

        .followup-stat {
          background: #FFFFFF;
          padding: 21px;
          border-radius: 12px;
          border-top: 4px solid #2563EB;
          box-shadow: 0 3px 12px rgba(30,41,59,0.06);
          transition: 0.2s;
        }

        .followup-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 7px 18px rgba(30,41,59,0.1);
        }

        .followup-stat:nth-child(2) {
          border-top-color: #F59E0B;
        }

        .followup-stat:nth-child(3) {
          border-top-color: #0D9488;
        }

        .followup-stat:nth-child(4) {
          border-top-color: #DC2626;
        }

        .followup-stat h3 {
          color: #64748B;
          font-size: 14px;
          margin: 0 0 12px;
        }

        .followup-stat h2 {
          color: #1E293B;
          font-size: 27px;
          margin: 0;
        }

        .followups-section {
          background: #FFFFFF;
          padding: 22px;
          border-radius: 12px;
          margin-bottom: 22px;
          box-shadow: 0 3px 12px rgba(30,41,59,0.05);
        }

        .followups-section h2 {
          color: #1E293B;
          font-size: 20px;
          margin: 0 0 17px;
          border-left: 4px solid #2563EB;
          padding-left: 10px;
        }

        .followups-controls {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 15px;
        }

        .followups-controls input,
        .followups-controls select,
        .followups-form input,
        .followups-form textarea,
        .followups-table select {
          padding: 11px 13px;
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          background: #FFFFFF;
          color: #1E293B;
          font-size: 14px;
          outline: none;
        }

        .followups-controls input {
          flex: 1;
          min-width: 220px;
        }

        .followups-controls select {
          min-width: 190px;
        }

        .followups-controls input:focus,
        .followups-controls select:focus,
        .followups-form input:focus,
        .followups-form textarea:focus,
        .followups-table select:focus {
          border-color: #2563EB;
          box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
        }

        .followups-table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .followups-table {
          width: 100%;
          min-width: 950px;
          border-collapse: collapse;
          margin-top: 12px;
          font-size: 13px;
        }

        .followups-table th {
          background: #1E293B;
          color: #FFFFFF;
          padding: 13px 11px;
          text-align: left;
          white-space: nowrap;
        }

        .followups-table td {
          border-bottom: 1px solid #E2E8F0;
          padding: 12px 11px;
          color: #475569;
        }

        .followups-table tbody tr:nth-child(even) {
          background: #F8FAFC;
        }

        .followups-table tbody tr:hover {
          background: #EFF6FF;
        }

        .followup-status {
          display: inline-block;
          padding: 5px 10px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
        }

        .followup-overdue {
          background: #FEE2E2;
          color: #B91C1C;
        }

        .followup-due-today {
          background: #FEF3C7;
          color: #92400E;
        }

        .followup-pending {
          background: #DBEAFE;
          color: #1D4ED8;
        }

        .followup-contacted {
          background: #CCFBF1;
          color: #115E59;
        }

        .followup-resolved {
          background: #DCFCE7;
          color: #166534;
        }

        .followup-button {
          background: #2563EB;
          color: #FFFFFF;
          border: none;
          padding: 9px 13px;
          border-radius: 7px;
          cursor: pointer;
          font-weight: 600;
          white-space: nowrap;
        }

        .followup-button:hover {
          background: #1D4ED8;
        }

        .followup-cancel {
          background: #64748B;
          color: #FFFFFF;
          border: none;
          padding: 10px 15px;
          margin-left: 10px;
          border-radius: 7px;
          cursor: pointer;
        }

        .followup-cancel:hover {
          background: #475569;
        }

        .followup-whatsapp {
          display: inline-block;
          background: #DCFCE7;
          color: #166534;
          padding: 7px 11px;
          border-radius: 6px;
          text-decoration: none;
          font-weight: 700;
        }

        .followup-whatsapp:hover {
          background: #BBF7D0;
        }

        .followups-form {
          display: flex;
          flex-direction: column;
          gap: 10px;
          max-width: 650px;
        }

        .followups-form label {
          font-weight: 600;
          color: #334155;
        }

        .followups-form input {
          max-width: 300px;
        }

        .followups-form textarea {
          width: 100%;
          min-height: 110px;
          resize: vertical;
          box-sizing: border-box;
        }

        .followups-empty {
          text-align: center;
          padding: 25px;
          color: #64748B;
          background: #F8FAFC;
          border-radius: 8px;
        }

        .followups-footer {
          background: linear-gradient(120deg, #1E293B, #334155);
          color: #FFFFFF;
          text-align: center;
          padding: 25px;
          border-radius: 12px;
          margin-top: 25px;
        }

        .followups-footer h3 {
          margin: 0 0 10px;
          color: #FFFFFF;
        }

        .followups-footer p {
          margin: 5px 0;
          color: #CBD5E1;
          font-size: 13px;
        }

        @media (max-width: 900px) {
          .followups-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .followups-page {
            padding: 12px;
          }

          .followups-header {
            padding: 18px;
          }

          .followups-header h1 {
            font-size: 23px;
          }

          .followups-stats {
            grid-template-columns: 1fr;
          }

          .followups-section {
            padding: 15px;
          }

          .followups-controls {
            flex-direction: column;
          }

          .followups-controls input,
          .followups-controls select {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
          }
        }
      `}</style>

      <div className="followups-header">
        <h1>NEW BILAL MOTORS</h1>
        <h2>Customer Follow-up Management</h2>
        <p>Overdue installment and customer follow-up records.</p>
      </div>

      {error && (
        <div className="followups-message followups-error">
          {error}
        </div>
      )}

      {message && (
        <div className="followups-message followups-success">
          {message}
        </div>
      )}

      <div className="followups-stats">
        <div className="followup-stat">
          <h3>Overdue Installments</h3>
          <h2>{overdueRows.length}</h2>
        </div>

        <div className="followup-stat">
          <h3>Due Today</h3>
          <h2>{todayRows.length}</h2>
        </div>

        <div className="followup-stat">
          <h3>Follow-up Records</h3>
          <h2>{followUps.length}</h2>
        </div>

        <div className="followup-stat">
          <h3>Pending Follow-ups</h3>
          <h2>
            {followUps.filter((item) => item.status === "Pending").length}
          </h2>
        </div>
      </div>

      <section className="followups-section">
        <h2>Overdue and Due Today Customers</h2>

        <div className="followups-controls">
          <input
            id="followUpSearch"
            name="followUpSearch"
            type="search"
            placeholder="Search customer, phone or vehicle..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            id="dueStatusFilter"
            name="dueStatusFilter"
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value)}
          >
            <option value="All">All Due Installments</option>
            <option value="Overdue">Overdue</option>
            <option value="Due Today">Due Today</option>
          </select>
        </div>

        <div className="followups-table-wrapper">
          <table className="followups-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Vehicle</th>
                <th>Installment</th>
                <th>Due Date</th>
                <th>Outstanding</th>
                <th>Status</th>
                <th>WhatsApp</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredCustomers.map((item) => (
                <tr key={`${item.sale._id}-${item.number}`}>
                  <td>{item.customerName}</td>
                  <td>{item.phone || "Not provided"}</td>
                  <td>{item.carName}</td>
                  <td>#{item.number}</td>
                  <td>{formatDate(item.dueDate)}</td>
                  <td>Rs. {money(item.outstanding)}</td>
                  <td>
                    <span className={`followup-status ${
                      item.status === "Overdue"
                        ? "followup-overdue"
                        : "followup-due-today"
                    }`}>
                      {item.status}
                    </span>
                  </td>

                  <td>
                    {item.phone ? (
                      <a
                        href={whatsappLink(item.phone)}
                        target="_blank"
                        rel="noreferrer"
                        className="followup-whatsapp"
                      >
                        Contact
                      </a>
                    ) : "Unavailable"}
                  </td>

                  <td>
                    <button
                      className="followup-button"
                      onClick={() => {
                        setSelectedSale(item.sale);
                        setError("");
                        setMessage("");
                      }}
                    >
                      Add Follow-up
                    </button>
                  </td>
                </tr>
              ))}

              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan="9">
                    {dueFilter === "Overdue" ? "No overdue installments found." : "No overdue or due-today installments found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedSale && (
        <section className="followups-section">
          <h2>Add Customer Follow-up</h2>

          <p>
            Customer:{" "}
            <strong>
              {selectedSale.customer?.name || "Walk-in Customer"}
            </strong>
          </p>

          <form onSubmit={saveFollowUp} className="followups-form">
            <label htmlFor="followUpDate">Follow-up Date</label>

            <input
              id="followUpDate"
              name="followUpDate"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              required
            />

            <label htmlFor="followUpNote">Follow-up Notes</label>

            <textarea
              id="followUpNote"
              name="followUpNote"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Example: Customer promised to pay tomorrow."
              required
            />

            <div>
              <button type="submit" className="followup-button">
                Save Follow-up
              </button>

              <button
                type="button"
                className="followup-cancel"
                onClick={() => setSelectedSale(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="followups-section">
        <h2>Follow-up History</h2>

        <div className="followups-controls">
          <select aria-label="Filter follow-up status" value={followUpFilter} onChange={(e) => setFollowUpFilter(e.target.value)}>
            <option value="All">All follow-ups</option>
            <option value="Pending">Pending</option>
            <option value="Contacted">Contacted</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        <div className="followups-table-wrapper">
          <table className="followups-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Vehicle</th>
                <th>Date</th>
                <th>Notes</th>
                <th>Status</th>
                <th>Update</th>
                <th>Delete</th>
              </tr>
            </thead>

            <tbody>
              {filteredFollowUps.map((item) => (
                <tr key={item._id}>
                  <td>{item.customer?.name || "Customer"}</td>
                  <td>{item.customer?.phone || "N/A"}</td>
                  <td>
                    {getCarName(item.sale)}
                  </td>
                  <td>{formatDate(item.followUpDate)}</td>
                  <td>{item.note}</td>
                  <td>
                    <span className={`followup-status ${
                      item.status === "Resolved"
                        ? "followup-resolved"
                        : item.status === "Contacted"
                        ? "followup-contacted"
                        : "followup-pending"
                    }`}>
                      {item.status}
                    </span>
                  </td>

                  <td>
                    <select
                      id={`history-status-${item._id}`}
                      name={`history-status-${item._id}`}
                      value={item.status}
                      onChange={(e) =>
                        updateStatus(item._id, e.target.value)
                      }
                    >
                      <option value="Pending">Pending</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </td>
                  <td><button type="button" className="followup-button" onClick={() => deleteFollowUp(item._id)}>Delete</button></td>
                </tr>
              ))}

              {filteredFollowUps.length === 0 && (
                <tr>
                  <td colSpan="8">No follow-up history found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default CustomerFollowUps;
