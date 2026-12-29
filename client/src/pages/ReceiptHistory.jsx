
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL, BUSINESS } from "../config";
import { getCar, getCarName, getRegistration } from "../utils/installments";

const API = API_BASE_URL;

function ReceiptHistory() {
  const [searchParams] = useSearchParams();
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const money = (amount) =>
    `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;

  const fetchReceipts = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(`${API}/sales/receipts`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load receipts");
      }

      setReceipts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
  }, []);

  const filteredReceipts = useMemo(() => {
    const term = search.toLowerCase().trim();
    const monthKey = (value) => {
      const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit" }).formatToParts(value);
      return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
    };
    const thisMonth = monthKey(new Date());
    return receipts.filter((receipt) => {
      if (searchParams.get("period") === "this-month") {
        const receiptMonth = monthKey(new Date(receipt.paidAt));
        if (receiptMonth !== thisMonth) return false;
      }
      if (!term) return true;
      const customer = receipt.sale?.customer || {};
      const car = getCar(receipt.sale) || {};

      return (
        String(receipt.receiptNumber || "").toLowerCase().includes(term) ||
        String(customer.name || "").toLowerCase().includes(term) ||
        String(customer.phone || "").toLowerCase().includes(term) ||
        String(car.company || "").toLowerCase().includes(term) ||
        String(car.model || "").toLowerCase().includes(term) ||
        String(car.registration || "").toLowerCase().includes(term)
      );
    });
  }, [receipts, search, searchParams]);

  const printReceipt = (receipt) => {
    setSelectedReceipt(receipt);

    setTimeout(() => {
      window.print();
    }, 300);
  };

  const closeReceipt = () => {
    setSelectedReceipt(null);
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  return (
    <div className="receipt-history-page">

      <style>{`
        .receipt-history-page {
          min-height: 100vh;
          padding: 35px 6%;
          background: #F5F6F8;
          color: #334155;
          font-family: Arial, sans-serif;
        }

        .receipt-header {
          background: linear-gradient(135deg, #FFFFFF, #EFF6FF);
          padding: 30px;
          border-radius: 12px;
          border-left: 5px solid #2563EB;
          margin-bottom: 25px;
          box-shadow: 0 4px 15px rgba(15,23,42,0.05);
        }

        .receipt-header h1 {
          font-size: 30px;
          font-weight: 900;
          letter-spacing: 1px;
          background: linear-gradient(90deg, #1E293B, #2563EB);
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          margin-bottom: 10px;
        }

        .receipt-header p {
          color: #64748B;
          margin-top: 6px;
        }

        .receipt-toolbar {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 20px;
          background: #FFFFFF;
          padding: 20px;
          border-radius: 10px;
          border: 1px solid #E2E8F0;
        }

        .receipt-toolbar input {
          flex: 1;
          min-width: 220px;
          padding: 13px;
          border: 1px solid #CBD5E1;
          border-radius: 6px;
          background: #FFFFFF;
          color: #334155;
        }

        .receipt-history-page button {
          padding: 11px 18px;
          border: none;
          border-radius: 6px;
          background: #2563EB;
          color: #FFFFFF;
          font-weight: bold;
          cursor: pointer;
          transition: 0.3s;
        }

        .receipt-history-page button:hover {
          background: #1D4ED8;
          transform: translateY(-1px);
        }

        .receipt-count {
          background: #FFFFFF;
          padding: 18px 22px;
          border-radius: 9px;
          border: 1px solid #E2E8F0;
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .receipt-count strong {
          color: #2563EB;
          font-size: 22px;
        }

        .receipt-table-wrapper {
          overflow-x: auto;
          background: #FFFFFF;
          border-radius: 10px;
          border: 1px solid #E2E8F0;
          box-shadow: 0 3px 12px rgba(15,23,42,0.04);
        }

        .receipt-history-page table {
          width: 100%;
          border-collapse: collapse;
          min-width: 850px;
        }

        .receipt-history-page th,
        .receipt-history-page td {
          padding: 16px;
          text-align: left;
          border-bottom: 1px solid #E2E8F0;
        }

        .receipt-history-page th {
          color: #FFFFFF;
          background: #1E293B;
          font-size: 13px;
          letter-spacing: 0.4px;
        }

        .receipt-history-page td {
          color: #475569;
          font-size: 14px;
        }

        .receipt-history-page tbody tr:hover {
          background: #EFF6FF;
        }

        .receipt-number {
          color: #2563EB !important;
          font-weight: bold;
        }

        .receipt-amount {
          color: #15803D !important;
          font-weight: bold;
        }

        .receipt-history-page .empty-message {
          padding: 35px;
          color: #64748B;
          text-align: center;
        }

        .receipt-error {
          background: #FEE2E2;
          color: #991B1B;
          padding: 15px;
          border-radius: 8px;
        }

        .receipt-paper {
          display: none;
        }

        .receipt-paper .brand {
          text-align: center;
          color: #1E293B;
          font-size: 28px;
          font-weight: 900;
          letter-spacing: 2px;
        }

        .receipt-paper .brand-line {
          width: 100px;
          height: 4px;
          background: #2563EB;
          margin: 10px auto;
        }

        .receipt-paper .receipt-title {
          text-align: center;
          color: #2563EB;
          font-weight: bold;
          margin-bottom: 25px;
        }

        .receipt-paper .receipt-section {
          color: #1E293B;
          border-bottom: 2px solid #2563EB;
          padding-bottom: 7px;
          margin: 22px 0 12px;
        }

        .receipt-paper p {
          margin: 12px 0;
          color: #334155;
        }

        .receipt-paper .amount-box {
          background: #EFF6FF;
          border: 1px solid #BFDBFE;
          padding: 18px;
          border-radius: 8px;
          margin: 20px 0;
          text-align: center;
        }

        .receipt-paper .amount-box strong {
          color: #1D4ED8;
          font-size: 25px;
        }

        .receipt-paper .receipt-footer {
          margin-top: 55px;
          display: flex;
          justify-content: space-between;
          gap: 20px;
        }

        .receipt-paper .thank-you {
          text-align: center;
          color: #2563EB;
          font-weight: bold;
          margin-top: 35px;
        }

        @media (max-width: 650px) {
          .receipt-history-page {
            padding: 20px 4%;
          }

          .receipt-header h1 {
            font-size: 24px;
          }

          .receipt-toolbar {
            padding: 14px;
          }

          .receipt-count {
            gap: 10px;
            flex-wrap: wrap;
          }
        }

        @media print {
          @page {
            size: A4;
            margin: 15mm;
          }

          body * {
            visibility: hidden !important;
          }

          .receipt-paper,
          .receipt-paper * {
            visibility: visible !important;
          }

          .receipt-paper {
            display: block !important;
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 20px;
            color: #000 !important;
            background: #FFFFFF !important;
            font-family: Arial, sans-serif;
          }

          .receipt-paper p,
          .receipt-paper h1,
          .receipt-paper h3 {
            color: #000 !important;
          }

          .receipt-paper .brand {
            color: #1E293B !important;
          }

          .receipt-paper .receipt-title,
          .receipt-paper .thank-you {
            color: #2563EB !important;
          }

          .receipt-paper .amount-box {
            background: #EFF6FF !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          .receipt-paper .receipt-footer {
            display: flex !important;
          }
        }
      `}</style>

      {/* HEADER */}

      <div className="receipt-header">
        <h1>NEW BILAL MOTORS</h1>
        <h2>Payment Receipt History</h2>
        <p>
          Search, manage and print previous customer payment receipts.
        </p>
      </div>

      {/* SEARCH */}

      <div className="receipt-toolbar">
        <input
          id="receiptSearch"
          name="receiptSearch"
          type="search"
          placeholder="Search receipt number, customer, mobile or car..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button onClick={fetchReceipts}>
          Refresh Receipts
        </button>
      </div>

      {/* RECEIPT COUNT */}

      {!loading && !error && (
        <div className="receipt-count">
          <div>
            <span>Total Receipts</span>
            <br />
            <strong>{filteredReceipts.length}</strong>
          </div>

          <div>
            <span>Total Collected</span>
            <br />
            <strong>
              {money(
                filteredReceipts.reduce(
                  (total, receipt) =>
                    total + Number(receipt.amount || 0),
                  0
                )
              )}
            </strong>
          </div>
        </div>
      )}

      {/* RECEIPT TABLE */}

      {loading ? (
        <p>Loading receipts...</p>
      ) : error ? (
        <p className="receipt-error">{error}</p>
      ) : (
        <div className="receipt-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Receipt Number</th>
                <th>Customer</th>
                <th>Mobile</th>
                <th>Car</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Payment Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredReceipts.length === 0 ? (
                <tr>
          <td colSpan="8" className="empty-message">
                    {searchParams.get("period") === "this-month" ? "No payments received this month." : "No receipts found."}
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((receipt) => (
                  <tr key={receipt._id}>
                    <td className="receipt-number">
                      {receipt.receiptNumber || "N/A"}
                    </td>

                    <td>
                      {receipt.sale?.customer?.name || "N/A"}
                    </td>

                    <td>
                      {receipt.sale?.customer?.phone || "N/A"}
                    </td>

                    <td>
                      {getCarName(receipt.sale)}
                    </td>

                    <td className="receipt-amount">
                      {money(receipt.amount)}
                    </td>

                    <td>{receipt.method || "Cash"}</td>

                    <td>{formatDate(receipt.paidAt)}</td>

                    <td>
                      <button onClick={() => printReceipt(receipt)}>
                        Print Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PRINTABLE RECEIPT */}

      {selectedReceipt && (
        <div className="receipt-paper">

          <h1 className="brand">NEW BILAL MOTORS</h1>
          <div className="brand-line"></div>

          <p className="receipt-title">
            OFFICIAL CUSTOMER PAYMENT RECEIPT
          </p>

          <p>
            <strong>Address:</strong>{" "}
            {BUSINESS.address}
          </p>

          <p>
            <strong>Contact:</strong> 03331765130
          </p>

          <hr />

          <p>
            <strong>Receipt Number:</strong>{" "}
            {selectedReceipt.receiptNumber || "N/A"}
          </p>

          <p>
            <strong>Payment Date:</strong>{" "}
            {formatDate(selectedReceipt.paidAt)}
          </p>

          <h3 className="receipt-section">Customer Details</h3>

          <p>
            <strong>Name:</strong>{" "}
            {selectedReceipt.sale?.customer?.name || "N/A"}
          </p>

          <p>
            <strong>Mobile:</strong>{" "}
            {selectedReceipt.sale?.customer?.phone || "N/A"}
          </p>

          <p>
            <strong>Address:</strong>{" "}
            {selectedReceipt.sale?.customer?.address || "N/A"}
          </p>

          <h3 className="receipt-section">Vehicle Details</h3>

          <p>
            <strong>Car:</strong>{" "}
            {getCarName(selectedReceipt.sale)}
          </p>

          <p>
            <strong>Registration:</strong>{" "}
            {getRegistration(selectedReceipt.sale) || "N/A"}
          </p>

          <h3 className="receipt-section">Payment Details</h3>

          <div className="amount-box">
            <p>PAYMENT RECEIVED</p>
            <strong>{money(selectedReceipt.amount)}</strong>
          </div>

          <p>
            <strong>Payment Method:</strong>{" "}
            {selectedReceipt.method || "Cash"}
          </p>

          <p>
            <strong>Note:</strong>{" "}
            {selectedReceipt.note || "N/A"}
          </p>

          <h3 className="receipt-section">Sale Summary</h3>

          <p>
            <strong>Total Sale Price:</strong>{" "}
            {money(selectedReceipt.sale?.salePrice)}
          </p>

          <p>
            <strong>Down Payment:</strong>{" "}
            {money(selectedReceipt.sale?.downPayment)}
          </p>

          <p>
            <strong>Remaining Balance After This Payment:</strong>{" "}
            {money(selectedReceipt.remainingBalance)}
          </p>

          <div className="receipt-footer">
            <p>Customer Signature: ______________</p>
            <p>Authorized Signature: ______________</p>
          </div>

          <p className="thank-you">
            Thank you for choosing NEW BILAL MOTORS!
          </p>

        </div>
      )}

      {selectedReceipt && (
        <div style={{ marginTop: 20 }}>
          <button onClick={closeReceipt}>
            Close Receipt
          </button>
        </div>
      )}

    </div>
  );
}

export default ReceiptHistory;
