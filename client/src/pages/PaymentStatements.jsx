
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL, BUSINESS } from "../config";
import { getCarName, getInstallmentRows, getRegistration } from "../utils/installments";

const API = API_BASE_URL;

function PaymentStatements() {
  const [searchParams] = useSearchParams();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [printSaleId, setPrintSaleId] = useState(null);

  const money = (amount) =>
    Number(amount || 0).toLocaleString("en-PK");

  const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString("en-PK") : "N/A";

  function getTotalPaid(sale) {
    const additionalPayments = (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    );

    return Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) + additionalPayments;
  }

  function getBalance(sale) {
    return Math.max(0, Number(sale.salePrice || 0) - getTotalPaid(sale));
  }

  useEffect(() => {
    async function fetchStatements() {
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
          throw new Error(data.message || "Unable to load statements");
        }

        setSales(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchStatements();
  }, []);

  const filteredSales = sales.filter((sale) => {
    if (searchParams.get("filter") === "outstanding" && getBalance(sale) <= 0) return false;
    const customer = sale.customer?.name || "";
    const email = sale.customer?.email || "";
    const phone = sale.customer?.phone || "";
    const address = sale.customer?.address || "";

    const car = `${getCarName(sale)} ${getRegistration(sale)}`;

    return `${customer} ${email} ${phone} ${address} ${car}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  function printStatement(saleId) {
    setPrintSaleId(saleId);

    setTimeout(() => {
      window.print();
    }, 200);
  }

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintSaleId(null);
    };

    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  if (loading) {
    return (
      <div className="statements-page">
        <h2>Loading payment statements...</h2>
      </div>
    );
  }

  return (
    <div className="statements-page">
      <style>{`
        .statements-page {
          background: #F5F6F8;
          min-height: 100vh;
          padding: 25px;
          color: #1E293B;
        }

        .statements-heading {
          background: linear-gradient(120deg, #ffffff, #eaf2ff);
          border-left: 5px solid #2563EB;
          padding: 25px;
          border-radius: 12px;
          margin-bottom: 22px;
          box-shadow: 0 3px 12px rgba(30, 41, 59, 0.06);
        }

        .statements-heading h1 {
          color: #1E293B;
          margin: 0 0 8px;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .statements-heading h2 {
          color: #2563EB;
          margin: 0 0 8px;
          font-size: 20px;
        }

        .statements-heading p {
          color: #64748B;
          margin: 5px 0;
        }

        .statement-search-box {
          background: #fff;
          padding: 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          box-shadow: 0 3px 12px rgba(30, 41, 59, 0.05);
        }

        .statement-search-box h3 {
          margin: 0 0 12px;
          color: #1E293B;
        }

        .statement-search-box input {
          width: 100%;
          max-width: 550px;
          padding: 12px 14px;
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          outline: none;
          font-size: 14px;
          box-sizing: border-box;
        }

        .statement-search-box input:focus {
          border-color: #2563EB;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }

        .statement-count {
          color: #475569;
          font-weight: 600;
          margin: 15px 0;
        }

        .statement-card {
          background: #fff;
          color: #1E293B;
          padding: 25px;
          border-radius: 12px;
          margin-bottom: 25px;
          box-shadow: 0 3px 14px rgba(30, 41, 59, 0.07);
          border: 1px solid #E2E8F0;
        }

        .statement-header {
          text-align: center;
          border-bottom: 3px solid #2563EB;
          padding-bottom: 18px;
          margin-bottom: 22px;
        }

        .statement-header h1 {
          color: #1E293B;
          font-size: 27px;
          font-weight: 800;
          letter-spacing: 1px;
          margin: 0 0 8px;
        }

        .statement-header h2 {
          color: #2563EB;
          font-size: 18px;
          margin: 5px 0 12px;
        }

        .statement-header p {
          color: #64748B;
          margin: 4px 0;
          font-size: 13px;
        }

        .statement-section-title {
          color: #1E293B;
          border-left: 4px solid #2563EB;
          padding-left: 10px;
          margin: 22px 0 12px;
          font-size: 17px;
        }

        .statement-card p {
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .statement-table {
          width: 100%;
          border-collapse: collapse;
          margin: 12px 0 20px;
          font-size: 14px;
        }

        .statement-table th,
        .statement-table td {
          border: 1px solid #E2E8F0;
          padding: 10px;
          text-align: left;
          overflow-wrap: anywhere;
        }

        .statement-table th {
          background: #EFF6FF;
          color: #1E293B;
          font-weight: 700;
        }

        .statement-table tbody tr:nth-child(even) {
          background: #F8FAFC;
        }

        .statement-schedule {
          margin: 0;
          padding-left: 12px;
          line-height: 1.45;
        }

        .statement-print-btn {
          background: #2563EB;
          color: white;
          padding: 11px 20px;
          border: none;
          border-radius: 7px;
          cursor: pointer;
          margin-top: 15px;
          font-weight: 600;
        }

        .statement-print-btn:hover {
          background: #1D4ED8;
        }

        .statement-error {
          background: #FEF2F2;
          color: #B91C1C;
          border: 1px solid #FECACA;
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 15px;
        }

        .statement-empty {
          background: white;
          padding: 25px;
          text-align: center;
          border-radius: 10px;
          color: #64748B;
        }

        @media (max-width: 700px) {
          .statements-page {
            padding: 12px;
          }

          .statement-card {
            padding: 14px;
            overflow-x: auto;
          }

          .statement-table {
            font-size: 12px;
          }

          .statement-table th,
          .statement-table td {
            padding: 7px;
          }

          .statements-heading h1 {
            font-size: 23px;
          }
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .statement-card.print-active,
          .statement-card.print-active * {
            visibility: visible !important;
          }

          .statement-card.print-active {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 15px !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            color: #000 !important;
          }

          .no-print {
            display: none !important;
          }

          .statement-table th {
            background: #EFF6FF !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          @page {
            size: A4;
            margin: 12mm;
          }
        }
      `}</style>

      <div className="no-print">
        <div className="statements-heading">
          <h1>NEW BILAL MOTORS</h1>
          <h2>Customer Payment Statements</h2>
          <p>Complete customer sales and installment records.</p>
        </div>

        {error && (
          <div className="statement-error">{error}</div>
        )}

        <div className="statement-search-box">
          <h3>Find Customer Statement</h3>

          <input
            id="statementSearch"
            name="statementSearch"
            type="search"
            placeholder="Search name, mobile, email, address or car..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <p className="statement-count">
            Total Statements: {filteredSales.length}
          </p>
        </div>
      </div>

      <div>
        {error ? (
          <div className="statement-empty">
            Unable to load customer statements.
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="statement-empty">
            {searchParams.get("filter") === "outstanding" ? "No customer balances are outstanding." : "No customer statements found."}
          </div>
        ) : (
          filteredSales.map((sale) => {
            const customer = sale.customer || {};
            const schedule = getInstallmentRows(sale);

            const totalPaid = getTotalPaid(sale);
            const balance = getBalance(sale);

            const customerType = customer.accountType || "registered";

            return (
              <div
                className={`statement-card ${
                  printSaleId === sale._id ? "print-active" : ""
                }`}
                key={sale._id}
              >
                <div className="statement-header">
                  <h1>NEW BILAL MOTORS</h1>
                  <h2>CUSTOMER PAYMENT STATEMENT</h2>

                  <p>
                    {BUSINESS.address}
                  </p>

                  <p>Owner: Abdul Rasheed Pathan</p>
                  <p>Contact: 03331765130</p>
                </div>

                <h3 className="statement-section-title">
                  Customer Information
                </h3>

                <p>
                  <strong>Name:</strong>{" "}
                  {customer.name || "Unknown Customer"}
                </p>

                <p>
                  <strong>Account Type:</strong>{" "}
                  {customerType === "walk-in"
                    ? "Walk-in Customer"
                    : "Registered Customer"}
                </p>

                <p>
                  <strong>Mobile:</strong>{" "}
                  {customer.phone || "Not provided"}
                </p>

                <p>
                  <strong>Email:</strong>{" "}
                  {customer.email || "No email account"}
                </p>

                <p>
                  <strong>Address:</strong>{" "}
                  {customer.address || "Not provided"}
                </p>

                <hr />

                <h3 className="statement-section-title">
                  Vehicle Information
                </h3>

                <p>
                  <strong>Vehicle:</strong>{" "}
                  {getCarName(sale)}
                </p>

                <p>
                  <strong>Registration:</strong>{" "}
                  {getRegistration(sale) || "Not recorded"}
                </p>

                <p>
                  <strong>Sale Date:</strong>{" "}
                  {formatDate(sale.createdAt)}
                </p>

                <hr />

                <h3 className="statement-section-title">
                  Sale Details
                </h3>

                <table className="statement-table">
                  <tbody>
                    <tr>
                      <th>Total Sale Price</th>
                      <td>Rs. {money(sale.salePrice)}</td>
                    </tr>

                    <tr>
                      <th>Initial Down Payment</th>
                      <td>Rs. {money(sale.downPayment)}</td>
                    </tr>

                    <tr>
                      <th>Number of Installments</th>
                      <td>{schedule.length || "Paid upfront"}</td>
                    </tr>

                    <tr>
                      <th>Installment Plan</th>
                      <td>
                        {schedule.length > 0 ? (
                          <ol className="statement-schedule">
                            {schedule.map((item) => (
                              <li key={item.number}>
                                Rs. {money(item.amount)} — {formatDate(item.dueDate)}
                              </li>
                            ))}
                          </ol>
                        ) : "No installments"}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <hr />

                <h3 className="statement-section-title">
                  Payment History
                </h3>

                <table className="statement-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Receipt Number</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Note</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr>
                      <td>1</td>
                      <td>Initial Payment</td>
                      <td>{formatDate(sale.createdAt)}</td>
                      <td>Rs. {money(sale.downPayment)}</td>
                      <td>N/A</td>
                      <td>Down Payment</td>
                    </tr>

                    {(sale.payments || []).filter((payment) => !payment.voidedAt).map((payment, index) => (
                      <tr key={payment._id || index}>
                        <td>{index + 2}</td>
                        <td>{payment.receiptNumber || "N/A"}</td>
                        <td>{formatDate(payment.paidAt)}</td>
                        <td>Rs. {money(payment.amount)}</td>
                        <td>{payment.method || "N/A"}</td>
                        <td>{payment.note || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <h3 className="statement-section-title">
                  Final Account Summary
                </h3>

                <table className="statement-table">
                  <tbody>
                    <tr>
                      <th>Total Sale Price</th>
                      <td>Rs. {money(sale.salePrice)}</td>
                    </tr>

                    <tr>
                      <th>Total Amount Paid</th>
                      <td>Rs. {money(totalPaid)}</td>
                    </tr>

                    <tr>
                      <th>Remaining Balance</th>
                      <td>
                        <strong>Rs. {money(balance)}</strong>
                      </td>
                    </tr>

                    <tr>
                      <th>Account Status</th>
                      <td>
                        <strong>
                          {balance === 0 ? "COMPLETED" : "PENDING"}
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ marginTop: "45px" }}>
                  <p>Customer Signature: ____________________</p>

                  <p style={{ marginTop: "30px" }}>
                    Owner Signature: ____________________
                  </p>
                </div>

                <p style={{ textAlign: "center", marginTop: "30px" }}>
                  Thank you for choosing NEW BILAL MOTORS!
                </p>

                <button
                  className="statement-print-btn no-print"
                  onClick={() => printStatement(sale._id)}
                >
                  Print Customer Statement
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default PaymentStatements;
