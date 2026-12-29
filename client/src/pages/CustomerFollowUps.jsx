
import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config";
import { getCarName, getLocalDateInputValue } from "../utils/installments";

const API = API_BASE_URL;

function CustomerFollowUps() {
  const [sales, setSales] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedSale, setSelectedSale] = useState(null);
  const [note, setNote] = useState("");
  const [followUpDate, setFollowUpDate] = useState(() => getLocalDateInputValue());

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const token = localStorage.getItem("token");

  const config = {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };

  const money = (amount) =>
    Number(amount || 0).toLocaleString("en-PK");

  const getRemaining = (sale) => {
    const paid = Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) +
      (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
      );

    return Math.max(0, Number(sale.salePrice || 0) - paid);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [salesResponse, followUpsResponse] = await Promise.all([
        axios.get(`${API}/sales`, config),
        axios.get(`${API}/follow-ups`, config)
      ]);

      setSales(salesResponse.data);
      setFollowUps(followUpsResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load customer follow-ups."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveFollowUp = async (e) => {
    e.preventDefault();

    if (!selectedSale || !note.trim()) {
      setError("Please enter a follow-up note.");
      return;
    }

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
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update status."
      );
    }
  };

  const pendingSales = sales.filter(
    (sale) => getRemaining(sale) > 0
  );

  const filteredSales = pendingSales.filter((sale) => {
    const customerName = sale.customer?.name || "";
    const phone = sale.customer?.phone || "";
    const carName = getCarName(sale);

    const matchesSearch =
      `${customerName} ${phone} ${carName}`
        .toLowerCase()
        .includes(search.toLowerCase());

    return matchesSearch;
  });

  const filteredFollowUps = followUps.filter((item) => {
    const matchesStatus =
      filter === "All" || item.status === filter;

    const matchesSearch =
      `${item.customer?.name || ""} ${item.customer?.phone || ""} ${item.note || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  const whatsappLink = (phone) => {
    const number = String(phone || "").replace(/\D/g, "");
    const formatted = number.startsWith("0")
      ? `92${number.slice(1)}`
      : number;

    return `https://wa.me/${formatted}`;
  };

  if (loading) {
    return <h2 style={{ padding: 30 }}>Loading follow-ups...</h2>;
  }

  return (
    <div style={styles.container}>
      <h1>Customer Follow-up Management</h1>

      <p style={styles.subtitle}>
        NEW BILAL MOTORS | Customer installment follow-up records
      </p>

      {error && <p style={styles.error}>{error}</p>}
      {message && <p style={styles.success}>{message}</p>}

      <div style={styles.cards}>
        <div style={styles.card}>
          <h3>Customers with Balance</h3>
          <h2>{pendingSales.length}</h2>
        </div>

        <div style={styles.card}>
          <h3>Total Follow-ups</h3>
          <h2>{followUps.length}</h2>
        </div>

        <div style={styles.card}>
          <h3>Pending Follow-ups</h3>
          <h2>
            {followUps.filter((item) => item.status === "Pending").length}
          </h2>
        </div>

        <div style={styles.card}>
          <h3>Resolved Follow-ups</h3>
          <h2>
            {followUps.filter((item) => item.status === "Resolved").length}
          </h2>
        </div>
      </div>

      <section style={styles.section}>
        <h2>Customers with Remaining Balance</h2>

        <input
          id="customerSearch"
          name="customerSearch"
          style={styles.input}
          placeholder="Search customer, phone or car..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div style={styles.tableWrapper}>
          <table className="follow-up-table" style={styles.table}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Car</th>
                <th>Remaining Balance</th>
                <th>Contact</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredSales.map((sale) => (
                <tr key={sale._id}>
                  <td>{sale.customer?.name || "Walk-in Customer"}</td>
                  <td>{sale.customer?.phone || "No phone"}</td>
                  <td>
                    {getCarName(sale)}
                  </td>
                  <td>Rs. {money(getRemaining(sale))}</td>
                  <td>
                    {sale.customer?.phone ? (
                      <a
                        href={whatsappLink(sale.customer.phone)}
                        target="_blank"
                        rel="noreferrer"
                        style={styles.whatsapp}
                      >
                        WhatsApp
                      </a>
                    ) : (
                      "Unavailable"
                    )}
                  </td>
                  <td>
                    <button
                      style={styles.button}
                      onClick={() => {
                        setSelectedSale(sale);
                        setError("");
                        setMessage("");
                      }}
                    >
                      Add Follow-up
                    </button>
                  </td>
                </tr>
              ))}

              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan="6">No customers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedSale && (
        <section style={styles.section}>
          <h2>Add Customer Follow-up</h2>

          <p>
            Customer: <strong>{selectedSale.customer?.name}</strong>
          </p>

          <p>
            Remaining Balance: Rs. {money(getRemaining(selectedSale))}
          </p>

          <form onSubmit={saveFollowUp}>
            <label htmlFor="followUpDate">Follow-up Date</label>

            <input
              id="followUpDate"
              name="followUpDate"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              required
              style={styles.input}
            />

            <label htmlFor="followUpNote">Follow-up Notes</label>

            <textarea
              id="followUpNote"
              name="followUpNote"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Example: Customer promised to pay next Monday."
              required
              style={styles.textarea}
            />

            <button type="submit" style={styles.button}>
              Save Follow-up
            </button>

            <button
              type="button"
              style={styles.cancelButton}
              onClick={() => setSelectedSale(null)}
            >
              Cancel
            </button>
          </form>
        </section>
      )}

      <section style={styles.section}>
        <h2>Follow-up History</h2>

        <select
          id="followUpStatusFilter"
          name="followUpStatusFilter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={styles.input}
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Contacted">Contacted</option>
          <option value="Resolved">Resolved</option>
        </select>

        <div style={styles.tableWrapper}>
          <table className="follow-up-table" style={styles.table}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Car</th>
                <th>Follow-up Date</th>
                <th>Notes</th>
                <th>Status</th>
                <th>Update Status</th>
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
                  <td>
                    {item.followUpDate
                      ? new Date(item.followUpDate).toLocaleDateString()
                      : "N/A"}
                  </td>
                  <td>{item.note}</td>
                  <td>{item.status}</td>
                  <td>
                    <select
                      id={`status-${item._id}`}
                      name={`status-${item._id}`}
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
                </tr>
              ))}

              {filteredFollowUps.length === 0 && (
                <tr>
                  <td colSpan="7">No follow-up records found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const styles = {
  container: {
    padding: "30px",
    maxWidth: "1400px",
    margin: "auto",
    color: "#222"
  },
  subtitle: {
    color: "#777",
    marginBottom: "25px"
  },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "15px",
    marginBottom: "30px"
  },
  card: {
    background: "#fff",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
  },
  section: {
    background: "#fff",
    padding: "22px",
    borderRadius: "10px",
    marginBottom: "25px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)"
  },
  input: {
    display: "block",
    width: "100%",
    maxWidth: "450px",
    padding: "11px",
    margin: "12px 0",
    border: "1px solid #ccc",
    borderRadius: "6px"
  },
  textarea: {
    display: "block",
    width: "100%",
    maxWidth: "600px",
    minHeight: "100px",
    padding: "11px",
    margin: "12px 0",
    border: "1px solid #ccc",
    borderRadius: "6px"
  },
  tableWrapper: {
    overflowX: "auto"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    marginTop: "15px",
    minWidth: "750px"
  },
  button: {
    background: "#b8860b",
    color: "#fff",
    border: "none",
    padding: "10px 14px",
    borderRadius: "5px",
    cursor: "pointer"
  },
  cancelButton: {
    background: "#777",
    color: "#fff",
    border: "none",
    padding: "10px 14px",
    marginLeft: "10px",
    borderRadius: "5px",
    cursor: "pointer"
  },
  whatsapp: {
    color: "#128c4a",
    fontWeight: "bold"
  },
  error: {
    color: "#b00020",
    background: "#ffe5e5",
    padding: "10px"
  },
  success: {
    color: "#167a36",
    background: "#e5f7e9",
    padding: "10px"
  }
};

export default CustomerFollowUps;
