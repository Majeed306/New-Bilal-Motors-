
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../config";
import { getInstallmentRows } from "../utils/installments";

const API = API_BASE_URL;

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);

  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("All");

  const [expandedCustomer, setExpandedCustomer] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [customerForm, setCustomerForm] = useState({ name: "", fatherName: "", phone: "", address: "" });
  const [notice, setNotice] = useState("");

  const money = (amount) =>
    "Rs. " + Number(amount || 0).toLocaleString("en-PK");

  function editCustomer(customer) {
    setEditingCustomer(customer);
    setNotice("");
    setCustomerForm({ name: customer.name || "", fatherName: customer.fatherName || "", phone: customer.phone || "", address: customer.address || "" });
  }

  async function saveCustomerEdit(event) {
    event.preventDefault();
    const response = await fetch(`${API}/dashboard/customers/${editingCustomer._id}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify(customerForm) });
    const data = await response.json();
    if (!response.ok) { setNotice(data.message || "Unable to update customer"); return; }
    setCustomers((rows) => rows.map((row) => row._id === editingCustomer._id ? data.customer : row));
    setEditingCustomer(null);
  }

  async function resetCustomerPassword(customer) {
    if (!window.confirm(`Create a temporary password for ${customer.name}?`)) return;
    const response = await fetch(`${API}/dashboard/customers/${customer._id}/reset-password`, { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    const data = await response.json();
    if (!response.ok) { setNotice(data.message || "Unable to reset password"); return; }
    setNotice(`Temporary password: ${data.temporaryPassword}`);
  }

  const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString("en-PK") : "N/A";

  useEffect(() => {
    async function fetchData() {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Please login as owner first");
        }

        const headers = {
          Authorization: `Bearer ${token}`
        };

        const [customerResponse, salesResponse] = await Promise.all([
          fetch(`${API}/dashboard/customers`, { headers }),
          fetch(`${API}/sales`, { headers })
        ]);

        const customerData = await customerResponse.json();
        const salesData = await salesResponse.json();

        if (!customerResponse.ok) {
          throw new Error(
            customerData.message || "Unable to load customers"
          );
        }

        if (!salesResponse.ok) {
          throw new Error(
            salesData.message || "Unable to load sales"
          );
        }

        setCustomers(Array.isArray(customerData) ? customerData : []);
        setSales(Array.isArray(salesData) ? salesData : []);

      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // GET CUSTOMER SALES
  const getCustomerSales = (customerId) => {
    return sales.filter((sale) => {
      const saleCustomer =
        typeof sale.customer === "object"
          ? sale.customer?._id
          : sale.customer;

      return String(saleCustomer) === String(customerId);
    });
  };

  // CUSTOMER SEARCH AND FILTER
  const filteredCustomers = customers.filter((customer) => {
    const searchText = [
      customer.name,
      customer.fatherName,
      customer.email,
      customer.phone,
      customer.address
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    const type = customer.accountType || "registered";

    const matchesType =
      accountFilter === "All" || type === accountFilter;

    return matchesSearch && matchesType;
  });

  const registeredCount = customers.filter(
    (customer) =>
      (customer.accountType || "registered") === "registered"
  ).length;

  const walkInCount = customers.filter(
    (customer) => customer.accountType === "walk-in"
  ).length;

  // CUSTOMER PAYMENT SUMMARY
  const getPaymentSummary = (customerId) => {
    const customerSales = getCustomerSales(customerId);

    let totalPrice = 0;
    let totalPaid = 0;
    let remainingBalance = 0;

    customerSales.forEach((sale) => {
      const salePrice = Number(sale.salePrice || 0);
      const downPayment = Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0);

      const installmentPayments = (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
        (total, payment) =>
          total + Number(payment.amount || 0),
        0
      );

      totalPrice += salePrice;
      totalPaid += downPayment + installmentPayments;

      remainingBalance += Math.max(
        0,
        salePrice - downPayment - installmentPayments
      );
    });

    return {
      totalPrice,
      totalPaid,
      remainingBalance,
      totalSales: customerSales.length
    };
  };

  return (
    <div className="admin-dashboard customer-management">
      {notice && !editingCustomer && <p className="sales-inline-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></p>}
      {editingCustomer && <div className="sale-edit-backdrop"><form className="sale-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-edit-title" onSubmit={saveCustomerEdit}>
        <h2 id="customer-edit-title">Edit customer</h2>
        <label>Name<input value={customerForm.name} onChange={(event) => setCustomerForm((form) => ({ ...form, name: event.target.value }))} required /></label>
        <label>Father's name<input value={customerForm.fatherName} onChange={(event) => setCustomerForm((form) => ({ ...form, fatherName: event.target.value }))} /></label>
        <label>Phone<input type="tel" value={customerForm.phone} onChange={(event) => setCustomerForm((form) => ({ ...form, phone: event.target.value }))} required /></label>
        <label>Address<input value={customerForm.address} onChange={(event) => setCustomerForm((form) => ({ ...form, address: event.target.value }))} /></label>
        {notice && <p role="alert">{notice}</p>}
        <div className="sale-edit-actions"><button type="button" onClick={() => setEditingCustomer(null)}>Cancel</button><button type="submit">Save customer</button></div>
      </form></div>}

      {/* HEADER */}
      <h1>NEW BILAL MOTORS</h1>
      <h2>Customer Management</h2>

      <p>
        Manage customers, car sales and installment payment history.
      </p>

      {/* CUSTOMER STATISTICS */}
      <div className="car-list">

        <div className="car-card">
          <h3>Total Customers</h3>
          <h2>{customers.length}</h2>
        </div>

        <div className="car-card">
          <h3>Registered Customers</h3>
          <h2>{registeredCount}</h2>
        </div>

        <div className="car-card">
          <h3>Walk-in Customers</h3>
          <h2>{walkInCount}</h2>
        </div>

      </div>

      {/* SEARCH */}
      <div className="customer-filters">
        <input
          id="customerSearch"
          name="customerSearch"
          type="search"
          placeholder="Search name, phone, email or address..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label htmlFor="accountFilter">
          Filter Customers
          <select
            id="accountFilter"
            name="accountFilter"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
          >
            <option value="All">All Customers</option>
            <option value="registered">Registered Customers</option>
            <option value="walk-in">Walk-in Customers</option>
          </select>
        </label>
      </div>

      {loading && <p>Loading customers and payment history...</p>}

      {error && (
        <p style={{ color: "red" }}>{error}</p>
      )}

      {/* CUSTOMER LIST */}
      {!loading && !error && (
        <div className="car-list">

          {filteredCustomers.length === 0 ? (
            <p>No customers found.</p>
          ) : (

            filteredCustomers.map((customer) => {
              const customerSales = getCustomerSales(customer._id);

              const summary = getPaymentSummary(customer._id);

              const isExpanded =
                expandedCustomer === customer._id;

              return (
                <div className="car-card" key={customer._id}>

                  <h2>{customer.name}</h2>
                  <div className="customer-card-actions">
                    <button type="button" onClick={() => editCustomer(customer)}>Edit Customer Details</button>
                    {customer.email && <button type="button" onClick={() => resetCustomerPassword(customer)}>Reset Password</button>}
                  </div>

                  <p>
                    <strong>Account Type:</strong>{" "}
                    {customer.accountType === "walk-in"
                      ? "Walk-in Customer"
                      : "Registered Customer"}
                  </p>

                  <p>
                    <strong>Mobile:</strong>{" "}
                    {customer.phone || "Not provided"}
                  </p>

                  {customer.fatherName && (
                    <p>
                      <strong>Father's Name:</strong> {customer.fatherName}
                    </p>
                  )}

                  <p>
                    <strong>Email:</strong>{" "}
                    {customer.email || "No email account"}
                  </p>

                  <p>
                    <strong>Address:</strong>{" "}
                    {customer.address || "Not provided"}
                  </p>

                  <p>
                    <strong>Added Date:</strong>{" "}
                    {formatDate(customer.createdAt)}
                  </p>

                  <hr />

                  <h3>Purchase Summary</h3>

                  <p>
                    <strong>Total Cars Purchased:</strong>{" "}
                    {summary.totalSales}
                  </p>

                  <p>
                    <strong>Total Sale Price:</strong>{" "}
                    {money(summary.totalPrice)}
                  </p>

                  <p>
                    <strong>Total Paid:</strong>{" "}
                    {money(summary.totalPaid)}
                  </p>

                  <p>
                    <strong>Remaining Balance:</strong>{" "}
                    {money(summary.remainingBalance)}
                  </p>

                  <button
                    onClick={() =>
                      setExpandedCustomer(
                        isExpanded ? null : customer._id
                      )
                    }
                  >
                    {isExpanded
                      ? "Hide Payment History"
                      : "View Payment History"}
                  </button>

                  {/* PAYMENT HISTORY */}
                  {isExpanded && (

                    <div style={{ marginTop: "20px" }}>

                      <h3>Customer Purchase & Payment History</h3>

                      {customerSales.length === 0 ? (
                        <p>
                          This customer has not purchased any cars yet.
                        </p>
                      ) : (

                        customerSales.map((sale) => {

                          const car = sale.car || sale.carDetails || {};
                          const schedule = getInstallmentRows(sale);

                          const installmentPayments =
                            (sale.payments || []).filter((payment) => !payment.voidedAt);

                          const totalInstallmentsPaid =
                            installmentPayments.reduce(
                              (total, payment) =>
                                total + Number(payment.amount || 0),
                              0
                            );

                          const totalPaid =
                            Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) +
                            totalInstallmentsPaid;

                          const remaining =
                            Math.max(
                              0,
                              Number(sale.salePrice || 0) - totalPaid
                            );

                          return (

                            <div
                              key={sale._id}
                              style={{
                                border: "1px solid #ccc",
                                padding: "15px",
                                marginTop: "15px",
                                borderRadius: "8px"
                              }}
                            >

                              <h3>
                                {car.company || car.brand || ""}{" "}
                                {car.model || "Car"}
                              </h3>

                              <p>
                                <strong>Registration:</strong>{" "}
                                {car.registration || car.registrationNumber || "N/A"}
                              </p>

                              <p>
                                <strong>Sale Date:</strong>{" "}
                                {formatDate(sale.createdAt)}
                              </p>

                              <p>
                                <strong>Total Price:</strong>{" "}
                                {money(sale.salePrice)}
                              </p>

                              <p>
                                <strong>Down Payment:</strong>{" "}
                                {money(sale.downPayment)}
                              </p>

                              <p>
                                <strong>Installments:</strong>{" "}
                                {schedule.length || "Paid upfront"}
                              </p>
                              {schedule.length > 0 && (
                                <ul className="customer-installment-plan">
                                  {schedule.map((item) => (
                                    <li key={item.number}>
                                      #{item.number}: {money(item.amount)} — {formatDate(item.dueDate)} ({item.status})
                                    </li>
                                  ))}
                                </ul>
                              )}

                              <p>
                                <strong>Total Installments Paid:</strong>{" "}
                                {money(totalInstallmentsPaid)}
                              </p>

                              <p>
                                <strong>Total Paid:</strong>{" "}
                                {money(totalPaid)}
                              </p>

                              <p>
                                <strong>Remaining Balance:</strong>{" "}
                                {money(remaining)}
                              </p>
                              <p><strong>Payment Status:</strong> {remaining === 0 ? "Fully Paid" : "Active"}</p>

                              <hr />

                              <h4>Installment Payment Records</h4>

                              {installmentPayments.length === 0 ? (
                                <p>No installment payments recorded yet.</p>
                              ) : (

                                installmentPayments.map((payment) => (

                                  <div
                                    key={payment._id}
                                    style={{
                                      padding: "10px",
                                      borderBottom: "1px solid #ddd"
                                    }}
                                  >

                                    <p>
                                      <strong>Receipt Number:</strong>{" "}
                                      {payment.receiptNumber || "N/A"}
                                    </p>

                                    <p>
                                      <strong>Amount:</strong>{" "}
                                      {money(payment.amount)}
                                    </p>

                                    <p>
                                      <strong>Payment Date:</strong>{" "}
                                      {formatDate(payment.paidAt)}
                                    </p>

                                    <p>
                                      <strong>Method:</strong>{" "}
                                      {payment.method || "N/A"}
                                    </p>

                                    <p>
                                      <strong>Note:</strong>{" "}
                                      {payment.note || "No note"}
                                    </p>

                                  </div>

                                ))

                              )}

                            </div>
                          );
                        })

                      )}

                    </div>
                  )}

                </div>
              );
            })

          )}

        </div>
      )}

    </div>
  );
}

export default Customers;
