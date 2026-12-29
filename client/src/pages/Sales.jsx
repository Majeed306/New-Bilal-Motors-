
import { useEffect, useState } from "react";
import { API_BASE_URL, BUSINESS } from "../config";
import { getInstallmentRows, getSchedule } from "../utils/installments";

const API = API_BASE_URL;

/* ================= CUSTOM SEARCHABLE DROPDOWN ================= */

function CustomSelect({
    id,
    value,
    onChange,
    options,
    placeholder,
    searchPlaceholder = "Search..."
}) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");

    const selected = options.find(
        (option) => String(option.value) === String(value)
    );

    const filteredOptions = options.filter((option) => {
        const text = `${option.label} ${option.searchText || ""}`;
        return text.toLowerCase().includes(search.trim().toLowerCase());
    });

    return (
        <div className="custom-select" id={id}>
            <button
                type="button"
                className="custom-select-trigger"
                onClick={() => {
                    setOpen(!open);
                    setSearch("");
                }}
                aria-expanded={open}
            >
                <span>{selected?.label || placeholder}</span>
                <span>{open ? "▲" : "▼"}</span>
            </button>

            {open && (
                <>
                    <div
                        className="custom-select-backdrop"
                        onClick={() => setOpen(false)}
                    />

                    <div className="custom-select-menu">
                        <input
                            type="text"
                            className="customer-search-input"
                            placeholder={searchPlaceholder}
                            value={search}
                            autoFocus
                            onChange={(e) => setSearch(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                        />

                        <div className="custom-select-results">
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map((option) => (
                                    <button
                                        type="button"
                                        key={option.value}
                                        className={`custom-select-option ${
                                            String(option.value) === String(value)
                                                ? "selected"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            onChange(option.value);
                                            setOpen(false);
                                            setSearch("");
                                        }}
                                    >
                                        {option.label}
                                    </button>
                                ))
                            ) : (
                                <p className="no-search-results">
                                    No results found.
                                </p>
                            )}
                        </div>

                        <div className="search-result-count">
                            {filteredOptions.length} result(s) found
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

/* ================= CUSTOM DATE PICKER ================= */

function CustomDatePicker({ id, value, onChange }) {
    const [open, setOpen] = useState(false);

    const [month, setMonth] = useState(() => {
        if (value) {
            const date = new Date(value + "T00:00:00");
            return new Date(date.getFullYear(), date.getMonth(), 1);
        }

        const today = new Date();
        return new Date(today.getFullYear(), today.getMonth(), 1);
    });

    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    const days = [
        ...Array(firstDay).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
    ];

    const selectedDate = value
        ? new Date(value + "T00:00:00")
        : null;

    const formatDate = (day) =>
        `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    const displayDate = value
        ? new Date(value + "T00:00:00").toLocaleDateString("en-PK", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })
        : "Select due date";

    return (
        <div className="custom-date-picker" id={id}>
            <button
                type="button"
                className="custom-date-trigger"
                onClick={() => setOpen((previous) => !previous)}
                aria-expanded={open}
            >
                <span>{displayDate}</span>
                <span>📅</span>
            </button>

            {open && (
                <>
                    <div
                        className="custom-date-backdrop"
                        onClick={() => setOpen(false)}
                    />

                    <div className="custom-calendar">
                        <div className="calendar-header">
                            <button
                                type="button"
                                onClick={() =>
                                    setMonth(new Date(year, monthIndex - 1, 1))
                                }
                            >
                                ‹
                            </button>

                            <strong>
                                {month.toLocaleDateString("en-US", {
                                    month: "long",
                                    year: "numeric"
                                })}
                            </strong>

                            <button
                                type="button"
                                onClick={() =>
                                    setMonth(new Date(year, monthIndex + 1, 1))
                                }
                            >
                                ›
                            </button>
                        </div>

                        <div className="calendar-grid">
                            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                                (day) => (
                                    <div className="calendar-weekday" key={day}>
                                        {day}
                                    </div>
                                )
                            )}

                            {days.map((day, index) => (
                                <button
                                    type="button"
                                    key={index}
                                    disabled={!day}
                                    className={`calendar-day ${
                                        day &&
                                        selectedDate &&
                                        selectedDate.getFullYear() === year &&
                                        selectedDate.getMonth() === monthIndex &&
                                        selectedDate.getDate() === day
                                            ? "selected"
                                            : ""
                                    }`}
                                    onClick={() => {
                                        if (!day) return;
                                        onChange(formatDate(day));
                                        setOpen(false);
                                    }}
                                >
                                    {day || ""}
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            className="calendar-today"
                            onClick={() => {
                                const today = new Date();

                                setMonth(
                                    new Date(
                                        today.getFullYear(),
                                        today.getMonth(),
                                        1
                                    )
                                );

                                onChange(
                                    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
                                );

                                setOpen(false);
                            }}
                        >
                            Select Today
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}

/* ================= MAIN SALES COMPONENT ================= */

function Sales() {
    const [cars, setCars] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [sales, setSales] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [actionNotice, setActionNotice] = useState("");
    const notify = (message) => setActionNotice(String(message || ""));

    const [carType, setCarType] = useState("inventory");
    const [customerType, setCustomerType] = useState("existing");

    const [manualCar, setManualCar] = useState({
        company: "",
        model: "",
        year: "",
        purchaseCost: "",
        expenses: "",
        registration: "",
        chassisNumber: "",
        engineNumber: ""
    });

    const [walkInCustomer, setWalkInCustomer] = useState({
        name: "",
        fatherName: "",
        phone: "",
        address: ""
    });

    const [form, setForm] = useState({
        car: "",
        customer: "",
        salePrice: "",
        downPayment: "",
        numberOfInstallments: "1",
        saleDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })
    });

    const [installments, setInstallments] = useState([
        { amount: "", dueDate: "" }
    ]);

    const [paymentForms, setPaymentForms] = useState({});
    const [receiptData, setReceiptData] = useState(null);
    const [editingSale, setEditingSale] = useState(null);
    const [editSalePrice, setEditSalePrice] = useState("");
    const [editDownPayment, setEditDownPayment] = useState("");
    const [editSchedule, setEditSchedule] = useState([]);

    const money = (amount) =>
        Number(amount || 0).toLocaleString("en-PK");

    const remainingToSchedule = Math.max(
        0,
        Number(form.salePrice || 0) - Number(form.downPayment || 0)
    );

    const scheduledTotal = installments.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    const balanceDifference = Number(
        (remainingToSchedule - scheduledTotal).toFixed(2)
    );

    const getPaid = (sale) =>
        Number(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment || 0) +
        (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
            (total, payment) => total + Number(payment.amount || 0),
            0
        );

    const getRemaining = (sale) =>
        Math.max(0, Number(sale.salePrice) - getPaid(sale));

    const getCarName = (sale) => {
        const car = sale.car || sale.carDetails;

        if (!car) return "Car information unavailable";

        return `${car.company || car.brand || ""} ${car.model || ""}`.trim();
    };

    /* ================= LOAD DATA ================= */

    async function loadData() {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login as owner first");
            }

            const headers = {
                Authorization: `Bearer ${token}`
            };

            const [
                carResponse,
                customerResponse,
                salesResponse
            ] = await Promise.all([
                fetch(`${API}/cars`),
                fetch(`${API}/dashboard/customers`, { headers }),
                fetch(`${API}/sales`, { headers })
            ]);

            const carData = await carResponse.json();
            const customerData = await customerResponse.json();
            const salesData = await salesResponse.json();

            if (!carResponse.ok) {
                throw new Error(carData.message || "Unable to load cars");
            }

            if (!customerResponse.ok) {
                throw new Error(
                    customerData.message || "Unable to load customers"
                );
            }

            if (!salesResponse.ok) {
                throw new Error(salesData.message || "Unable to load sales");
            }

            setCars(
                Array.isArray(carData)
                    ? carData.filter((car) => car.status === "Available")
                    : []
            );

            setCustomers(
                Array.isArray(customerData)
                    ? customerData
                    : customerData.customers || []
            );

            setSales(Array.isArray(salesData) ? salesData : []);

            setError("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    /* ================= FORM HANDLERS ================= */

    function handleChange(e) {
        const { name, value } = e.target;
        const nextForm = { ...form, [name]: value };

        if (name === "salePrice" || name === "downPayment") {
            const fullPayment =
                nextForm.salePrice !== "" &&
                nextForm.downPayment !== "" &&
                Number(nextForm.salePrice) > 0 &&
                Number(nextForm.downPayment) === Number(nextForm.salePrice);

            if (fullPayment) {
                nextForm.numberOfInstallments = "0";
                setInstallments([]);
            } else if (form.numberOfInstallments === "0") {
                nextForm.numberOfInstallments = "1";
                setInstallments([{ amount: "", dueDate: "" }]);
            }
        }

        setForm(nextForm);
    }

    function handleInstallmentCount(value) {
        const count = Number(value);

        setForm((previous) => ({
            ...previous,
            numberOfInstallments: value,
            downPayment: count === 0
                ? (previous.salePrice || previous.downPayment)
                : (previous.numberOfInstallments === "0" && Number(previous.downPayment) === Number(previous.salePrice) ? "0" : previous.downPayment)
        }));

        setInstallments((previous) =>
            Array.from(
                { length: count },
                (_, index) => previous[index] || {
                    amount: "",
                    dueDate: ""
                }
            )
        );
    }

    function handleInstallmentChange(index, field, value) {
        setInstallments((previous) =>
            previous.map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            )
        );
    }

    function divideEqually() {
        const count = installments.length;

        if (!count || remainingToSchedule <= 0) return;

        const totalInPaisa = Math.round(remainingToSchedule * 100);
        const baseAmount = Math.floor(totalInPaisa / count);

        const updated = installments.map((item, index) => {
            const amountInPaisa =
                index === count - 1
                    ? totalInPaisa - baseAmount * (count - 1)
                    : baseAmount;

            return {
                ...item,
                amount: (amountInPaisa / 100).toFixed(2)
            };
        });

        setInstallments(updated);
    }

    function resetForm() {
        setCarType("inventory");
        setCustomerType("existing");

        setManualCar({
            company: "",
            model: "",
            year: "",
            purchaseCost: "",
            expenses: "",
            registration: "",
            chassisNumber: "",
            engineNumber: ""
        });

        setWalkInCustomer({
            name: "",
            fatherName: "",
            phone: "",
            address: ""
        });

        setForm({
            car: "",
            customer: "",
            salePrice: "",
            downPayment: "",
            numberOfInstallments: "1",
            saleDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })
        });

        setInstallments([{ amount: "", dueDate: "" }]);
    }

    /* ================= CREATE SALE ================= */

    async function createSale(e) {
        e.preventDefault();

        const salePrice = Number(form.salePrice);
        const downPayment = Number(form.downPayment);
        const balance = Number((salePrice - downPayment).toFixed(2));
        const count = balance === 0 ? 0 : Number(form.numberOfInstallments);

        if (
            !Number.isFinite(salePrice) ||
            !Number.isFinite(downPayment) ||
            salePrice <= 0 ||
            downPayment < 0 ||
            downPayment > salePrice
        ) {
            notify("Please enter a valid sale price and down payment.");
            return;
        }

        if (carType === "inventory" && !form.car) {
            notify("Please select an available inventory car.");
            return;
        }

        if (carType === "manual") {
            if (
                !manualCar.company.trim() ||
                !manualCar.model.trim() ||
                !manualCar.year ||
                manualCar.purchaseCost === ""
            ) {
                notify("Please enter car company, model, year and purchase cost.");
                return;
            }

            if (
                !Number.isFinite(Number(manualCar.purchaseCost)) ||
                Number(manualCar.purchaseCost) < 0 ||
                (manualCar.expenses !== "" && (!Number.isFinite(Number(manualCar.expenses)) || Number(manualCar.expenses) < 0))
            ) {
                notify("Please enter a valid purchase cost and expenses.");
                return;
            }

            const year = Number(manualCar.year);

            if (
                !Number.isInteger(year) ||
                year < 1900 ||
                year > new Date().getFullYear() + 1
            ) {
                notify("Please enter a valid car manufacturing year.");
                return;
            }
        }

        if (!Number.isInteger(count) || count < 0 || count > 60) {
            notify("Please select a valid number of installments (0–60).");
            return;
        }

        if (balance > 0 && count === 0) {
            notify("Please select at least one installment.");
            return;
        }

        if (balance === 0 && count !== 0) {
            notify("Select 0 installments because the full amount is paid upfront.");
            return;
        }

        if (balance > 0) {
            if (installments.length !== count) {
                notify("Please check the number of installment rows.");
                return;
            }

            for (let i = 0; i < installments.length; i++) {
                if (
                    !installments[i].amount ||
                    Number(installments[i].amount) <= 0
                ) {
                    notify(`Enter a valid amount for installment ${i + 1}.`);
                    return;
                }

                if (!installments[i].dueDate) {
                    notify(`Select a due date for installment ${i + 1}.`);
                    return;
                }
            }

            if (Math.abs(balanceDifference) > 0.01) {
                notify(`Installment total must equal Rs. ${money(balance)}.`);
                return;
            }

            for (let i = 1; i < installments.length; i++) {
                if (
                    new Date(installments[i].dueDate + "T00:00:00") <
                    new Date(installments[i - 1].dueDate + "T00:00:00")
                ) {
                    notify(
                        "Please arrange installment dates in chronological order."
                    );
                    return;
                }
            }
        }

        if (customerType === "walkin") {
            if (
                !walkInCustomer.name.trim() ||
                !walkInCustomer.phone.trim()
            ) {
                notify(
                    "Please enter the walk-in customer's name and mobile number."
                );
                return;
            }
        } else if (!form.customer) {
            notify("Please select a customer.");
            return;
        }

        setSaving(true);

        try {
            const token = localStorage.getItem("token");
            const schedule = balance > 0
                ? installments.map((item) => ({
                    amount: Number(item.amount),
                    dueDate: item.dueDate
                }))
                : [];

            const salePayload = {
                salePrice,
                downPayment,
                saleDate: form.saleDate,
                installmentSchedule: schedule
            };

            if (customerType === "walkin") {
                salePayload.walkInCustomer = walkInCustomer;
            } else {
                salePayload.customer = form.customer;
            }

            if (carType === "inventory") {
                salePayload.car = form.car;
            } else {
                salePayload.carDetails = {
                    company: manualCar.company.trim(),
                    model: manualCar.model.trim(),
                    year: Number(manualCar.year),
                    purchaseCost: Number(manualCar.purchaseCost),
                    expenses: Number(manualCar.expenses || 0),
                    registration: manualCar.registration.trim(),
                    chassisNumber: manualCar.chassisNumber.trim(),
                    engineNumber: manualCar.engineNumber.trim()
                };
            }

            const response = await fetch(`${API}/sales`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(salePayload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to create sale");
            }

            notify("Car sale recorded successfully!");

            resetForm();
            await loadData();

        } catch (err) {
            notify(err.message);
        } finally {
            setSaving(false);
        }
    }

    /* ================= PAYMENT HANDLING ================= */

    function handlePaymentChange(saleId, field, value) {
        setPaymentForms((previous) => ({
            ...previous,
            [saleId]: {
                ...previous[saleId],
                [field]: value
            }
        }));
    }

    async function saleAction(sale, action) {
        const token = localStorage.getItem("token");
        const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
        try {
            if (action === "edit") {
                setEditingSale(sale);
                setEditSalePrice(String(sale.salePrice));
                setEditDownPayment(String(sale.downPaymentVoid?.voidedAt ? 0 : sale.downPayment));
                setEditSchedule(getInstallmentRows(sale).filter((row) => row.outstanding > 0).map((row) => ({ amount: String(row.outstanding), dueDate: new Date(row.dueDate).toISOString().slice(0, 10) })));
                return;
            } else if (action === "cancel") {
                const reason = window.prompt("Why are you cancelling this sale?");
                if (!reason?.trim() || !window.confirm("Cancel and retain this sale in the audit history?")) return;
                const response = await fetch(`${API}/sales/${sale._id}`, { method: "DELETE", headers, body: JSON.stringify({ reason }) });
                const data = await response.json(); if (!response.ok) throw new Error(data.message);
            } else {
                const reason = window.prompt("Why are you voiding this payment?");
                if (!reason?.trim() || !window.confirm("Void this payment? It will remain in the audit history.")) return;
                const response = await fetch(`${API}/sales/${sale._id}/payments/${action}`, { method: "DELETE", headers, body: JSON.stringify({ reason }) });
                const data = await response.json(); if (!response.ok) throw new Error(data.message);
            }
            await loadData();
        } catch (error) { notify(error.message || "Unable to update sale"); }
    }

    async function saveSaleEdit(event) {
        event.preventDefault();
        if (!editingSale) return;
        const headers = { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` };
        const schedule = editSchedule.map((row) => ({ amount: Number(row.amount), dueDate: row.dueDate }));
        try {
            const response = await fetch(`${API}/sales/${editingSale._id}`, { method: "PUT", headers, body: JSON.stringify({ salePrice: Number(editSalePrice), downPayment: Number(editDownPayment), installmentSchedule: schedule }) });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Unable to update sale.");
            setEditingSale(null);
            notify("Sale and installment schedule updated.");
            await loadData();
        } catch (editError) { notify(editError.message || "Unable to update sale."); }
    }

    function printAgreement(sale) {
        const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        const car = sale.car || sale.carDetails || {};
        const rows = (sale.installmentSchedule || []).map((row) => `<tr><td>${escape(row.installmentNumber)}</td><td>Rs. ${money(row.amount)}</td><td>${escape(new Date(row.dueDate).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" }))}</td></tr>`).join("");
        const win = window.open("", "_blank", "width=850,height=900");
        if (!win) { notify("Allow pop-ups to print the sale agreement."); return; }
        win.document.write(`<!doctype html><title>Sale Agreement</title><style>body{font:16px Arial;margin:40px;color:#172033}h1{text-align:center}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:9px;text-align:left}.sign{display:flex;justify-content:space-between;margin-top:90px}</style><h1>NEW BILAL MOTORS</h1><h2>Vehicle Sale Agreement</h2><p>Date: ${escape(new Date(sale.saleDate || sale.createdAt).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" }))}</p><p>Customer: ${escape(sale.customer?.name)}</p><p>Phone: ${escape(sale.customer?.phone)}</p><p>Vehicle: ${escape(`${car.company || ""} ${car.model || ""} ${car.year || ""}`)}</p><p>Registration: ${escape(car.registration || "Not registered")}</p><p>Total price: Rs. ${money(sale.salePrice)}</p><p>Down payment: Rs. ${money(sale.downPayment)}</p><p>Balance: Rs. ${money(Math.max(0, sale.salePrice - getPaid(sale)))}</p><h3>Installment Schedule</h3><table><thead><tr><th>No.</th><th>Amount</th><th>Due date</th></tr></thead><tbody>${rows || "<tr><td colspan=3>Paid in full</td></tr>"}</tbody></table><div class="sign"><span>Customer signature __________________</span><span>Dealer signature __________________</span></div>`);
        win.document.close(); win.focus(); win.print();
    }

    async function recordPayment(e, sale) {
        e.preventDefault();

        const saleId = sale._id;
        const paymentForm = paymentForms[saleId] || {};
        const amount = Number(paymentForm.amount);

        if (!amount || amount <= 0) {
            notify("Please enter a valid payment amount");
            return;
        }

        if (amount > getRemaining(sale)) {
            notify("Payment cannot exceed the remaining balance");
            return;
        }

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/sales/${saleId}/payments`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        amount,
                        method: paymentForm.method || "Cash",
                        note: paymentForm.note || ""
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to record payment"
                );
            }

            const savedPayments = data.sale?.payments || [];
            const savedPayment = savedPayments[savedPayments.length - 1];

            setReceiptData({
                sale,
                payment: savedPayment
                    ? {
                        ...savedPayment,
                        receiptNumber:
                            savedPayment.receiptNumber || data.receiptNumber
                    }
                    : {
                        receiptNumber: data.receiptNumber,
                        amount,
                        method: paymentForm.method || "Cash",
                        note: paymentForm.note || "",
                        paidAt: new Date().toISOString()
                    },
                remainingBalance: Math.max(
                    0,
                    getRemaining(sale) - amount
                )
            });

            setPaymentForms((previous) => ({
                ...previous,
                [saleId]: {
                    amount: "",
                    method: "Cash",
                    note: ""
                }
            }));

            await loadData();

            notify(
                "Payment recorded successfully! Your receipt is ready to print."
            );

        } catch (err) {
            notify(err.message);
        }
    }

    function printReceipt() {
        window.print();
    }

    /* ================= INSTALLMENT HISTORY ================= */

    /* ================= SEARCH OPTIONS ================= */

    const carOptions = cars.map((car) => ({
        value: car._id,

        label: `${car.company || car.brand || ""} ${car.model || ""} (${car.registration || "Unregistered"})`,

        searchText: [
            car.company,
            car.brand,
            car.model,
            car.year,
            car.registration,
            car.chassisNumber,
            car.engineNumber
        ].filter(Boolean).join(" ")
    }));

    const customerOptions = customers.map((customer) => ({
        value: customer._id,

        label: `${customer.name || "Unknown"} - ${customer.phone || customer.email || "No contact"}`,

        searchText: [
            customer.name,
            customer.fatherName,
            customer.phone,
            customer.email,
            customer.address
        ].filter(Boolean).join(" ")
    }));

    /* ================= VALIDATION ================= */

    if (loading) {
        return (
            <div className="admin-dashboard">
                <h2>Loading sales...</h2>
            </div>
        );
    }

    const canSubmit =
        !saving &&
        (
            carType === "inventory"
                ? Boolean(form.car)
                : Boolean(
                    manualCar.company.trim() &&
                    manualCar.model.trim() &&
                    manualCar.year &&
                    manualCar.purchaseCost !== ""
                )
        ) &&
        form.salePrice !== "" &&
        form.downPayment !== "" &&
        Number(form.downPayment) <= Number(form.salePrice) &&
        (
            customerType === "existing"
                ? Boolean(form.customer)
                : Boolean(
                    walkInCustomer.name.trim() &&
                    walkInCustomer.phone.trim()
                )
        ) &&
        (
            remainingToSchedule === 0
                ? true
                : (
                    Number(form.numberOfInstallments) > 0 &&
                    installments.length === Number(form.numberOfInstallments) &&
                    Math.abs(balanceDifference) <= 0.01 &&
                    installments.every(
                        (item) =>
                            Number(item.amount) > 0 && item.dueDate
                    )
                )
        );

    /* ================= PAGE DESIGN ================= */

    return (
        <div className="admin-dashboard sales-page">
            {actionNotice && <div className="sales-inline-notice" role="status"><span>{actionNotice}</span><button type="button" aria-label="Dismiss message" onClick={() => setActionNotice("")}>×</button></div>}
            {editingSale && <div className="sale-edit-backdrop"><form className="sale-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="sale-edit-title" onSubmit={saveSaleEdit}>
                <h2 id="sale-edit-title">Edit sale and schedule</h2>
                <label>Sale price<input type="number" min="1" step="1" value={editSalePrice} onChange={(event) => setEditSalePrice(event.target.value)} required /></label>
                <label>Down payment<input type="number" min="0" step="1" value={editDownPayment} onChange={(event) => setEditDownPayment(event.target.value)} required /></label>
                <div className="sale-edit-schedule-heading"><strong>Installment schedule</strong><button type="button" onClick={() => setEditSchedule((rows) => [...rows, { amount: "", dueDate: "" }])}>Add installment</button></div>
                {editSchedule.map((row, index) => <div className="sale-edit-row" key={"edit-" + index}>
                    <label>Amount<input type="number" min="0.01" step="0.01" value={row.amount} onChange={(event) => setEditSchedule((rows) => rows.map((item, i) => i === index ? { ...item, amount: event.target.value } : item))} required /></label>
                    <label>Due date<input type="date" value={row.dueDate} onChange={(event) => setEditSchedule((rows) => rows.map((item, i) => i === index ? { ...item, dueDate: event.target.value } : item))} required /></label>
                    <button type="button" aria-label={"Remove installment " + (index + 1)} onClick={() => setEditSchedule((rows) => rows.filter((_, i) => i !== index))}>Remove</button>
                </div>)}
                <p>Adjust the remaining balance after payments already received. Past receipts remain in the history.</p>
                <div className="sale-edit-actions"><button type="button" onClick={() => setEditingSale(null)}>Cancel</button><button type="submit">Save sale</button></div>
            </form></div>}

            <style>{`

                .sales-page {
                    max-width: 1150px;
                    margin: 0 auto;
                    font-size: 16px;
                }

                .sales-page .sale-main-card {
                    background: #FFFFFF;
                    border: 1px solid #E2E8F0;
                    border-radius: 14px;
                    padding: 25px;
                    box-shadow: 0 4px 18px rgba(15,23,42,.06);
                    margin: 20px 0 30px;
                }

                .sales-page .sale-section-title {
                    color: #1E293B;
                    font-size: 23px;
                    font-weight: 700;
                    margin: 0 0 22px;
                }

                .sales-page .sale-grid {
                    display: grid;
                    grid-template-columns: repeat(2,minmax(0,1fr));
                    gap: 18px;
                }

                .sales-page .sale-field {
                    display: flex;
                    flex-direction: column;
                    gap: 9px;
                    min-width: 0;
                }

                .sales-page .sale-field.full {
                    grid-column: 1 / -1;
                }

                .sales-page .sale-field label {
                    color: #334155;
                    font-size: 16px;
                    font-weight: 700;
                }

                .sales-page .sale-field input,
                .sales-page .sale-field select {
                    width: 100%;
                    min-height: 54px;
                    padding: 12px 15px;
                    border: 1px solid #CBD5E1;
                    border-radius: 9px;
                    background: #FFFFFF;
                    color: #1E293B;
                    box-sizing: border-box;
                    font-size: 17px;
                    font-weight: 500;
                }

                .sales-page .sale-field input:focus,
                .sales-page .sale-field select:focus {
                    outline: none;
                    border-color: #2563EB;
                    box-shadow: 0 0 0 3px rgba(37,99,235,.12);
                }

                .sales-page .choice-buttons {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 10px;
                    margin-bottom: 20px;
                }

                .sales-page .choice-button {
                    padding: 13px 18px;
                    min-height: 48px;
                    border: 1px solid #CBD5E1;
                    border-radius: 8px;
                    background: #FFFFFF;
                    color: #334155;
                    cursor: pointer;
                    font-size: 15px;
                    font-weight: 700;
                }

                .sales-page .choice-button.active {
                    background: #EFF6FF;
                    border-color: #2563EB;
                    color: #1D4ED8;
                }

                .sales-page .manual-car-box {
                    margin-top: 18px;
                    padding: 20px;
                    background: #F8FAFC;
                    border: 1px solid #CBD5E1;
                    border-radius: 10px;
                }

                .sales-page .manual-car-box h3 {
                    margin: 0 0 17px;
                    color: #1E293B;
                }

                .sales-page .optional-text {
                    font-size: 13px;
                    color: #64748B;
                    font-weight: 500;
                }

                .sales-page .schedule-section {
                    margin-top: 25px;
                    padding: 20px;
                    border: 1px solid #DBEAFE;
                    background: #F8FAFC;
                    border-radius: 11px;
                }

                .sales-page .schedule-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    flex-wrap: wrap;
                    margin-bottom: 17px;
                }

                .sales-page .schedule-header h3 {
                    color: #1E293B;
                    margin: 0;
                    font-size: 20px;
                }

                .sales-page .installment-row {
                    display: grid;
                    grid-template-columns: 140px 1fr 1fr;
                    align-items: end;
                    gap: 14px;
                    padding: 16px;
                    background: #FFFFFF;
                    border: 1px solid #E2E8F0;
                    border-radius: 9px;
                    margin-bottom: 11px;
                }

                .sales-page .installment-number {
                    font-size: 17px;
                    font-weight: 700;
                    color: #1D4ED8;
                    padding-bottom: 17px;
                }

                .sales-page .schedule-summary {
                    display: grid;
                    grid-template-columns: repeat(3,1fr);
                    gap: 12px;
                    margin-top: 18px;
                }

                .sales-page .summary-item {
                    padding: 15px;
                    border-radius: 9px;
                    background: #FFFFFF;
                    border: 1px solid #E2E8F0;
                }

                .sales-page .summary-item span {
                    display: block;
                    color: #64748B;
                    font-size: 14px;
                    margin-bottom: 8px;
                }

                .sales-page .summary-item strong {
                    color: #1E293B;
                    font-size: 19px;
                }

                .sales-page .sale-primary-btn {
                    width: 100%;
                    margin-top: 23px;
                    min-height: 54px;
                    background: #2563EB;
                    color: white;
                    border: none;
                    border-radius: 8px;
                    font-size: 17px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .sales-page .sale-primary-btn:disabled {
                    opacity: .55;
                    cursor: not-allowed;
                }

                .sales-page .sale-secondary-btn {
                    background: #EFF6FF;
                    color: #1D4ED8;
                    border: 1px solid #BFDBFE;
                    padding: 13px 17px;
                    border-radius: 8px;
                    cursor: pointer;
                    font-size: 15px;
                    font-weight: 700;
                }

                .sales-page .sale-record-card {
                    background: #FFFFFF;
                    border: 1px solid #E2E8F0;
                    border-radius: 12px;
                    padding: 20px;
                    margin: 15px 0;
                }

                .sales-page .sale-record-card h3 {
                    color: #1E293B;
                }

                .sales-page .sale-record-actions { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin:16px 0 22px; }
                .sales-page .sale-record-actions .sale-action-button { display:inline-flex; align-items:center; justify-content:center; min-height:42px; margin:0; padding:10px 15px; border:1px solid transparent; border-radius:8px; font-size:14px; font-weight:700; line-height:1.25; cursor:pointer; }
                .sales-page .sale-record-actions .sale-edit-button { color:#fff; background:#2563eb; }
                .sales-page .sale-record-actions .sale-edit-button:hover { background:#1d4ed8; }
                .sales-page .sale-record-actions .sale-cancel-button { color:#b91c1c; background:#fff; border-color:#fecaca; }
                .sales-page .sale-record-actions .sale-cancel-button:hover { background:#fef2f2; }
                .sales-page .sale-record-actions .sale-print-button { color:#1d4ed8; background:#eff6ff; border-color:#bfdbfe; }
                .sales-page .sale-record-actions .sale-print-button:hover { background:#dbeafe; }

                .sales-page .sale-history-row {
                    padding: 12px 0;
                    border-bottom: 1px solid #E2E8F0;
                }

                .sales-page .sale-history-row:last-child {
                    border-bottom: none;
                }

                .sales-page .sale-status {
                    font-size: 15px;
                    font-weight: 700;
                    margin-top: 14px;
                }

                /* SEARCHABLE DROPDOWN */

                .sales-page .custom-select,
                .sales-page .custom-date-picker {
                    position: relative;
                    width: 100%;
                }

                .sales-page .custom-select-trigger,
                .sales-page .custom-date-trigger {
                    width: 100%;
                    min-height: 54px;
                    padding: 12px 16px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 12px;
                    background: #FFFFFF;
                    color: #1E293B;
                    border: 1px solid #CBD5E1;
                    border-radius: 9px;
                    font-size: 17px;
                    font-weight: 600;
                    text-align: left;
                    cursor: pointer;
                }

                .sales-page .custom-select-backdrop,
                .sales-page .custom-date-backdrop {
                    position: fixed;
                    inset: 0;
                    z-index: 1000;
                    background: transparent;
                }

                .sales-page .custom-select-menu {
                    position: absolute;
                    top: calc(100% + 5px);
                    left: 0;
                    right: 0;
                    max-height: 360px;
                    display: flex;
                    flex-direction: column;
                    background: #FFFFFF;
                    border: 1px solid #CBD5E1;
                    border-radius: 9px;
                    box-shadow: 0 8px 25px rgba(15,23,42,.18);
                    z-index: 1001;
                    overflow: hidden;
                }

                .sales-page .customer-search-input {
                    width: 100%;
                    min-height: 54px;
                    padding: 12px 15px;
                    box-sizing: border-box;
                    border: none;
                    border-bottom: 2px solid #DBEAFE;
                    outline: none;
                    background: #FFFFFF;
                    color: #1E293B;
                    font-size: 16px;
                    position: relative;
                    z-index: 2;
                }

                .sales-page .customer-search-input:focus {
                    border-bottom-color: #2563EB;
                }

                .sales-page .custom-select-results {
                    overflow-y: auto;
                    max-height: 250px;
                }

                .sales-page .custom-select-option {
                    display: block;
                    width: 100%;
                    min-height: 48px;
                    padding: 12px 16px;
                    border: none;
                    border-bottom: 1px solid #F1F5F9;
                    background: #FFFFFF;
                    color: #1E293B;
                    font-size: 16px;
                    font-weight: 500;
                    text-align: left;
                    cursor: pointer;
                }

                .sales-page .custom-select-option:hover,
                .sales-page .custom-select-option.selected {
                    background: #DBEAFE;
                    color: #1D4ED8;
                    font-weight: 700;
                }

                .sales-page .no-search-results {
                    padding: 15px;
                    margin: 0;
                    color: #64748B;
                    text-align: center;
                }

                .sales-page .search-result-count {
                    padding: 9px 14px;
                    background: #F8FAFC;
                    border-top: 1px solid #E2E8F0;
                    color: #64748B;
                    font-size: 13px;
                }

                /* CALENDAR */

                .sales-page .custom-calendar {
                    position: absolute;
                    top: calc(100% + 5px);
                    left: 0;
                    width: min(340px,90vw);
                    padding: 15px;
                    background: #FFFFFF;
                    border: 1px solid #CBD5E1;
                    border-radius: 12px;
                    box-shadow: 0 8px 25px rgba(15,23,42,.18);
                    z-index: 1001;
                }

                .sales-page .calendar-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 15px;
                }

                .sales-page .calendar-header strong {
                    font-size: 18px;
                    color: #1E293B;
                }

                .sales-page .calendar-header button {
                    width: 40px;
                    height: 40px;
                    border: none;
                    border-radius: 7px;
                    background: #EFF6FF;
                    color: #1D4ED8;
                    font-size: 27px;
                    cursor: pointer;
                }

                .sales-page .calendar-grid {
                    display: grid;
                    grid-template-columns: repeat(7,1fr);
                    gap: 5px;
                }

                .sales-page .calendar-weekday {
                    padding: 8px 0;
                    text-align: center;
                    color: #64748B;
                    font-size: 14px;
                    font-weight: 700;
                }

                .sales-page .calendar-day {
                    min-width: 0;
                    height: 42px;
                    border: none;
                    border-radius: 7px;
                    background: #F8FAFC;
                    color: #1E293B;
                    font-size: 16px;
                    font-weight: 600;
                    cursor: pointer;
                }

                .sales-page .calendar-day:hover:not(:disabled) {
                    background: #DBEAFE;
                    color: #1D4ED8;
                }

                .sales-page .calendar-day.selected {
                    background: #2563EB;
                    color: #FFFFFF;
                }

                .sales-page .calendar-day:disabled {
                    background: transparent;
                    cursor: default;
                }

                .sales-page .calendar-today {
                    width: 100%;
                    min-height: 44px;
                    margin-top: 13px;
                    border: none;
                    border-radius: 7px;
                    background: #EFF6FF;
                    color: #1D4ED8;
                    font-size: 16px;
                    font-weight: 700;
                    cursor: pointer;
                }

                #payment-receipt {
                    display: none;
                }

                @media(max-width:700px) {
                    .sales-page .sale-main-card {
                        padding: 16px;
                    }

                    .sales-page .sale-grid {
                        grid-template-columns: 1fr;
                    }

                    .sales-page .installment-row {
                        grid-template-columns: 1fr;
                    }

                    .sales-page .installment-number {
                        padding-bottom: 0;
                    }

                    .sales-page .schedule-summary {
                        grid-template-columns: 1fr;
                    }
                }

                @media print {
                    body * {
                        visibility: hidden !important;
                    }

                    #payment-receipt,
                    #payment-receipt * {
                        visibility: visible !important;
                    }

                    #payment-receipt {
                        display: block !important;
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        padding: 25px;
                        box-sizing: border-box;
                        color: #000;
                        background: #fff;
                        font-family: Arial,sans-serif;
                    }

                    .no-print {
                        display: none !important;
                    }

                    #payment-receipt h1,
                    #payment-receipt h2,
                    #payment-receipt h3,
                    #payment-receipt p {
                        color: #000 !important;
                    }

                    #payment-receipt .receipt-line {
                        border-bottom: 1px solid #999;
                        padding: 9px 0;
                    }
                }

            `}</style>

            <div className="no-print">

                <h1>Installment Management</h1>

                <p>Record car sales and manage customer installments.</p>

                {error && (
                    <p style={{ color: "#DC2626" }}>{error}</p>
                )}

                {receiptData && (
                    <div className="sale-main-card">
                        <h2>Payment Receipt Ready</h2>

                        <p>
                            Payment of Rs. {money(receiptData.payment.amount)} was recorded.
                        </p>

                        <button
                            type="button"
                            className="sale-secondary-btn"
                            onClick={printReceipt}
                        >
                            Print Payment Receipt
                        </button>
                    </div>
                )}

                {/* NEW SALE FORM */}

                <div className="sale-main-card">

                    <h2 className="sale-section-title">
                        Record New Car Sale
                    </h2>

                    <form onSubmit={createSale}>

                        {/* CAR INFORMATION */}

                        <h3>1. Car Information</h3>

                        <div className="choice-buttons">

                            <button
                                type="button"
                                className={`choice-button ${
                                    carType === "inventory" ? "active" : ""
                                }`}
                                onClick={() => {
                                    setCarType("inventory");

                                    setForm((previous) => ({
                                        ...previous,
                                        car: ""
                                    }));
                                }}
                            >
                                Available Inventory Car
                            </button>

                            <button
                                type="button"
                                className={`choice-button ${
                                    carType === "manual" ? "active" : ""
                                }`}
                                onClick={() => {
                                    setCarType("manual");

                                    setForm((previous) => ({
                                        ...previous,
                                        car: ""
                                    }));
                                }}
                            >
                                Outside Showroom / New Car
                            </button>

                        </div>

                        {carType === "inventory" ? (

                            <div className="sale-grid">

                                <div className="sale-field full">

                                    <label>Select Available Car</label>

                                    <CustomSelect
                                        id="sale-car"
                                        value={form.car}
                                        onChange={(value) =>
                                            setForm((previous) => ({
                                                ...previous,
                                                car: value
                                            }))
                                        }
                                        placeholder="Choose an available car"
                                        searchPlaceholder="Search car company, model, registration, chassis..."
                                        options={carOptions}
                                    />

                                    {cars.length === 0 && (
                                        <span className="optional-text">
                                            No available inventory cars. Select the outside showroom option to enter a car manually.
                                        </span>
                                    )}

                                </div>

                            </div>

                        ) : (

                            <div className="manual-car-box">

                                <h3>Enter Car Details Manually</h3>

                                <div className="sale-grid">

                                    <div className="sale-field">
                                        <label>Company / Make</label>

                                        <input
                                            value={manualCar.company}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    company: e.target.value
                                                })
                                            }
                                            placeholder="Example: Toyota"
                                            required
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>Car Model</label>

                                        <input
                                            value={manualCar.model}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    model: e.target.value
                                                })
                                            }
                                            placeholder="Example: Corolla GLI"
                                            required
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>Manufacturing Year</label>

                                        <input
                                            type="number"
                                            min="1900"
                                            max={new Date().getFullYear() + 1}
                                            value={manualCar.year}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    year: e.target.value
                                                })
                                            }
                                            placeholder="Example: 2022"
                                            required
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>Purchase Cost (PKR)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={manualCar.purchaseCost}
                                            onChange={(e) => setManualCar({ ...manualCar, purchaseCost: e.target.value })}
                                            placeholder="What you paid for the car"
                                            required
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>Expenses (PKR) <span className="optional-text">(Optional)</span></label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={manualCar.expenses}
                                            onChange={(e) => setManualCar({ ...manualCar, expenses: e.target.value })}
                                            placeholder="Repair or other costs"
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>
                                            Registration Number
                                            <span className="optional-text"> (Optional)</span>
                                        </label>

                                        <input
                                            value={manualCar.registration}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    registration: e.target.value.toUpperCase()
                                                })
                                            }
                                            placeholder="Example: ABC-123"
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>
                                            Chassis Number
                                            <span className="optional-text"> (Optional)</span>
                                        </label>

                                        <input
                                            value={manualCar.chassisNumber}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    chassisNumber: e.target.value
                                                })
                                            }
                                            placeholder="Enter chassis number"
                                        />
                                    </div>

                                    <div className="sale-field">
                                        <label>
                                            Engine Number
                                            <span className="optional-text"> (Optional)</span>
                                        </label>

                                        <input
                                            value={manualCar.engineNumber}
                                            onChange={(e) =>
                                                setManualCar({
                                                    ...manualCar,
                                                    engineNumber: e.target.value
                                                })
                                            }
                                            placeholder="Enter engine number"
                                        />
                                    </div>

                                </div>
                            </div>
                        )}

                        <hr style={{ margin: "25px 0", borderColor: "#E2E8F0" }} />

                        {/* CUSTOMER INFORMATION */}

                        <div className="sale-form-section">

                            <h3>2. Customer Information</h3>

                            <div className="choice-buttons">

                                <button
                                    type="button"
                                    className={`choice-button ${
                                        customerType === "existing" ? "active" : ""
                                    }`}
                                    onClick={() => setCustomerType("existing")}
                                >
                                    Existing Customer
                                </button>

                                <button
                                    type="button"
                                    className={`choice-button ${
                                        customerType === "walkin" ? "active" : ""
                                    }`}
                                    onClick={() => setCustomerType("walkin")}
                                >
                                    Walk-in Customer
                                </button>

                            </div>

                            <div className="sale-grid">

                                {customerType === "existing" ? (

                                    <div className="sale-field full">

                                        <label>Select Customer</label>

                                        <CustomSelect
                                            id="sale-customer"
                                            value={form.customer}
                                            onChange={(value) =>
                                                setForm((previous) => ({
                                                    ...previous,
                                                    customer: value
                                                }))
                                            }
                                            placeholder="Choose customer"
                                            searchPlaceholder="Search customer name, father's name, mobile number or email..."
                                            options={customerOptions}
                                        />

                                        <span className="optional-text">
                                            Search using customer name, father's name, contact number or email.
                                        </span>

                                    </div>

                                ) : (

                                    <>

                                        <div className="sale-field">
                                            <label>Customer Name</label>

                                            <input
                                                value={walkInCustomer.name}
                                                onChange={(e) =>
                                                    setWalkInCustomer({
                                                        ...walkInCustomer,
                                                        name: e.target.value
                                                    })
                                                }
                                                placeholder="Enter customer name"
                                                required
                                            />
                                        </div>

                                        <div className="sale-field">
                                            <label>Father's Name</label>

                                            <input
                                                value={walkInCustomer.fatherName}
                                                onChange={(e) =>
                                                    setWalkInCustomer({
                                                        ...walkInCustomer,
                                                        fatherName: e.target.value
                                                    })
                                                }
                                                placeholder="Enter father's name"
                                            />
                                        </div>

                                        <div className="sale-field">
                                            <label>Mobile Number</label>

                                            <input
                                                type="tel"
                                                value={walkInCustomer.phone}
                                                onChange={(e) =>
                                                    setWalkInCustomer({
                                                        ...walkInCustomer,
                                                        phone: e.target.value
                                                    })
                                                }
                                                placeholder="03001234567"
                                                required
                                            />
                                        </div>

                                        <div className="sale-field full">
                                            <label>Address (Optional)</label>

                                            <input
                                                value={walkInCustomer.address}
                                                onChange={(e) =>
                                                    setWalkInCustomer({
                                                        ...walkInCustomer,
                                                        address: e.target.value
                                                    })
                                                }
                                                placeholder="Enter customer address"
                                            />
                                        </div>

                                    </>

                                )}

                            </div>
                        </div>

                        <hr style={{ margin: "25px 0", borderColor: "#E2E8F0" }} />

                        {/* SALE DETAILS */}

                        <div className="sale-form-section">

                            <h3>3. Sale & Installment Details</h3>

                            <div className="sale-grid">

                                <div className="sale-field">
                                    <label>Sale Date</label>
                                    <input name="saleDate" type="date" value={form.saleDate} onChange={handleChange} required />
                                </div>

                                <div className="sale-field">
                                    <label>Total Selling Price (PKR)</label>

                                    <input
                                        name="salePrice"
                                        type="number"
                                        min="1"
                                        value={form.salePrice}
                                        onChange={handleChange}
                                        placeholder="Example: 3000000"
                                        required
                                    />
                                </div>

                                <div className="sale-field">
                                    <label>Down Payment (PKR)</label>

                                    <input
                                        name="downPayment"
                                        type="number"
                                        min="0"
                                        value={form.downPayment}
                                        onChange={handleChange}
                                        placeholder="Example: 1000000"
                                        required
                                    />
                                </div>

                                <div className="sale-field full">
                                    <>
                                        <label>Number of Installments</label>
                                        <CustomSelect
                                                id="installment-count"
                                                value={form.numberOfInstallments}
                                                onChange={handleInstallmentCount}
                                                placeholder="Select installments"
                                                searchPlaceholder="Search installments..."
                                                options={[
                                                    { value: "0", label: "0 - Full Payment" },
                                                    ...Array.from({ length: 60 }, (_, index) => ({
                                                        value: String(index + 1),
                                                        label: `${index + 1} Installment${index === 0 ? "" : "s"}`
                                                    }))
                                                ]}
                                        />
                                        {remainingToSchedule === 0 && form.salePrice !== "" && <div className="full-payment-notice">Full cash payment — 0 installments.</div>}
                                    </>
                                </div>

                            </div>
                        </div>

                        {/* INSTALLMENT SCHEDULE */}

                        {Number(form.numberOfInstallments) > 0 &&
                            remainingToSchedule > 0 && (

                            <div className="schedule-section">

                                <div className="schedule-header">

                                    <h3>Installment Schedule</h3>

                                    <button
                                        type="button"
                                        className="sale-secondary-btn"
                                        onClick={divideEqually}
                                    >
                                        Divide Amount Equally
                                    </button>

                                </div>

                                {installments.map((item, index) => (

                                    <div className="installment-row" key={index}>

                                        <div className="installment-number">
                                            Installment {index + 1}
                                        </div>

                                        <div className="sale-field">

                                            <label>Amount (PKR)</label>

                                            <input
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                placeholder="Enter amount"
                                                value={item.amount}
                                                onChange={(e) =>
                                                    handleInstallmentChange(
                                                        index,
                                                        "amount",
                                                        e.target.value
                                                    )
                                                }
                                                required
                                            />

                                        </div>

                                        <div className="sale-field">

                                            <label>Due Date</label>

                                            <CustomDatePicker
                                                id={`date-${index}`}
                                                value={item.dueDate}
                                                onChange={(value) =>
                                                    handleInstallmentChange(
                                                        index,
                                                        "dueDate",
                                                        value
                                                    )
                                                }
                                            />

                                        </div>

                                    </div>

                                ))}

                                <div className="schedule-summary">

                                    <div className="summary-item">
                                        <span>Remaining Balance</span>
                                        <strong>
                                            Rs. {money(remainingToSchedule)}
                                        </strong>
                                    </div>

                                    <div className="summary-item">
                                        <span>Scheduled Total</span>
                                        <strong>
                                            Rs. {money(scheduledTotal)}
                                        </strong>
                                    </div>

                                    <div className="summary-item">
                                        <span>Balance to Allocate</span>

                                        <strong style={{
                                            color:
                                                Math.abs(balanceDifference) <= 0.01
                                                    ? "#16A34A"
                                                    : "#DC2626"
                                        }}>
                                            Rs. {money(balanceDifference)}
                                        </strong>
                                    </div>

                                </div>

                                {Math.abs(balanceDifference) <= 0.01 ? (

                                    <p className="sale-status" style={{ color: "#16A34A" }}>
                                        ✓ Installment amounts match the remaining balance.
                                    </p>

                                ) : (

                                    <p className="sale-status" style={{ color: "#DC2626" }}>
                                        Adjust installment amounts to match the remaining balance.
                                    </p>

                                )}

                            </div>
                        )}

                        {Number(form.numberOfInstallments) === 0 &&
                            remainingToSchedule === 0 && (

                            <div className="schedule-section">
                                <p style={{ color: "#16A34A", fontWeight: 700 }}>
                                    Full payment selected. No installments are required.
                                </p>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="sale-primary-btn"
                            disabled={!canSubmit}
                        >
                            {saving ? "Saving Sale..." : "Save Car Sale"}
                        </button>

                    </form>
                </div>

                {/* ================= RECORDED SALES ================= */}

                <div className="car-list">

                    <h2>Recorded Sales & Payments</h2>

                    {sales.length === 0 ? (

                        <p>No sales recorded yet.</p>

                    ) : (

                        sales.map((sale) => {

                            const remaining = getRemaining(sale);
                            const paymentForm = paymentForms[sale._id] || {};
                            const schedule = getSchedule(sale);
                            const saleCar = sale.car || sale.carDetails;

                            return (

                                <div className="sale-record-card" key={sale._id}>

                                    <h3>{getCarName(sale)}</h3>

                                    <p>
                                        Car Source: {sale.car ? "Inventory Car" : "Outside Showroom"}
                                    </p>

                                    <p>
                                        Registration: {saleCar?.registration || "Unregistered"}
                                    </p>

                                    {saleCar?.chassisNumber && (
                                        <p>Chassis Number: {saleCar.chassisNumber}</p>
                                    )}

                                    <p>
                                        Customer: {sale.customer?.name || "Unknown"}
                                    </p>

                                    <p>
                                        Contact: {sale.customer?.phone || sale.customer?.email || "Not provided"}
                                    </p>

                                    <p>Sale Price: Rs. {money(sale.salePrice)}</p>

                                    <p>Down Payment: Rs. {money(sale.downPayment)}</p>
                                    <p>Sale Date: {new Date(sale.saleDate || sale.createdAt).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</p>

                                    <p>Total Paid: Rs. {money(getPaid(sale))}</p>

                                    <p>Remaining Balance: Rs. {money(remaining)}</p>
                                    <p className={remaining === 0 ? "sale-fully-paid" : "sale-payment-active"}>Payment Status: {remaining === 0 ? "Fully Paid" : "Active"}</p>
                                    <div className="card-actions sale-record-actions"><button className="sale-action-button sale-edit-button" type="button" onClick={() => saleAction(sale, "edit")}>Edit Sale / Schedule</button><button className="sale-action-button sale-cancel-button" type="button" onClick={() => saleAction(sale, "cancel")}>Cancel Sale</button><button className="sale-action-button sale-print-button" type="button" onClick={() => printAgreement(sale)}>Print Sale Agreement</button></div>

                                    <h3>Installment Schedule</h3>

                                    {schedule.length === 0 ? (

                                        <p>No installments scheduled.</p>

                                    ) : (

                                        schedule.map((item, index) => (

                                            <div
                                                className="sale-history-row"
                                                key={item._id || index}
                                            >

                                                <strong>
                                                    Installment {item.number || index + 1}
                                                </strong>

                                                <p>
                                                    Amount: Rs. {money(item.amount)}
                                                </p>

                                                <p>
                                                    Due Date:{" "}
                                                    {item.dueDate
                                                        ? new Date(item.dueDate).toLocaleDateString()
                                                        : "Not set"}
                                                </p>

                                            </div>

                                        ))

                                    )}

                                    <h3>Payment History</h3>

                                    {(sale.payments || []).length === 0 ? (

                                        <p>No additional payments recorded yet.</p>

                                    ) : (

                                        sale.payments.map((payment, index) => (

                                            <div
                                                className="sale-history-row"
                                                key={payment._id || index}
                                            >

                                                <p>
                                                    Rs. {money(payment.amount)} — {payment.method}
                                                </p>

                                                <p>
                                                    Date: {new Date(payment.paidAt).toLocaleDateString()}
                                                </p>

                                                {payment.note && (
                                                    <p>Note: {payment.note}</p>
                                                )}

                                                {payment.receiptNumber && (
                                                    <p>Receipt: {payment.receiptNumber}</p>
                                                )}
                                                <button type="button" onClick={() => saleAction(sale, payment._id)}>Void payment</button>

                                            </div>

                                        ))

                                    )}

                                    {remaining > 0 ? (

                                        <div className="sale-main-card">

                                            <h3>Collect Installment Payment</h3>

                                            <form onSubmit={(e) => recordPayment(e, sale)}>

                                                <div className="sale-grid">

                                                    <div className="sale-field">

                                                        <label>Payment Amount (PKR)</label>

                                                        <input
                                                            type="number"
                                                            min="0.01"
                                                            step="0.01"
                                                            max={remaining}
                                                            value={paymentForm.amount || ""}
                                                            onChange={(e) =>
                                                                handlePaymentChange(
                                                                    sale._id,
                                                                    "amount",
                                                                    e.target.value
                                                                )
                                                            }
                                                            placeholder="Enter amount"
                                                            required
                                                        />

                                                    </div>

                                                    <div className="sale-field">

                                                        <label>Payment Method</label>

                                                        <select
                                                            value={paymentForm.method || "Cash"}
                                                            onChange={(e) =>
                                                                handlePaymentChange(
                                                                    sale._id,
                                                                    "method",
                                                                    e.target.value
                                                                )
                                                            }
                                                        >
                                                            <option value="Cash">Cash</option>
                                                            <option value="Bank Transfer">Bank Transfer</option>
                                                            <option value="Online">Online</option>
                                                        </select>

                                                    </div>

                                                    <div className="sale-field full">

                                                        <label>Payment Note (Optional)</label>

                                                        <input
                                                            value={paymentForm.note || ""}
                                                            onChange={(e) =>
                                                                handlePaymentChange(
                                                                    sale._id,
                                                                    "note",
                                                                    e.target.value
                                                                )
                                                            }
                                                            placeholder="Example: First installment"
                                                        />

                                                    </div>

                                                </div>

                                                <button
                                                    type="submit"
                                                    className="sale-primary-btn"
                                                >
                                                    Record Payment
                                                </button>

                                            </form>

                                        </div>

                                    ) : (

                                        <h3 style={{ color: "#16A34A" }}>
                                            Fully Paid
                                        </h3>

                                    )}

                                </div>

                            );

                        })

                    )}

                </div>

            </div>

            {/* ================= PRINTABLE RECEIPT ================= */}

            {receiptData && (

                <div id="payment-receipt">

                    <h1 style={{ fontSize: "30px", marginBottom: "5px" }}>
                        NEW BILAL MOTORS
                    </h1>

                    <p>Car Sales & Installment Management</p>

                    <p>
                        {BUSINESS.address}
                    </p>

                    <p>Owner: Abdul Rasheed Pathan</p>

                    <p>Contact: 03331765130</p>

                    <h2>PAYMENT RECEIPT</h2>

                    <p className="receipt-line">
                        <strong>Receipt Date:</strong>{" "}
                        {new Date(
                            receiptData.payment.paidAt || Date.now()
                        ).toLocaleString()}
                    </p>

                    <p className="receipt-line">
                        <strong>Receipt Number:</strong>{" "}
                        {receiptData.payment.receiptNumber || "Not available"}
                    </p>

                    <p className="receipt-line">
                        <strong>Customer Name:</strong>{" "}
                        {receiptData.sale.customer?.name || "Unknown"}
                    </p>

                    <p className="receipt-line">
                        <strong>Mobile Number:</strong>{" "}
                        {receiptData.sale.customer?.phone || "Not provided"}
                    </p>

                    <p className="receipt-line">
                        <strong>Car:</strong>{" "}
                        {getCarName(receiptData.sale)}
                    </p>

                    <p className="receipt-line">
                        <strong>Registration:</strong>{" "}
                        {(receiptData.sale.car || receiptData.sale.carDetails)?.registration || "Unregistered"}
                    </p>

                    <h3>Payment Information</h3>

                    <p className="receipt-line">
                        <strong>Amount Received:</strong>{" "}
                        Rs. {money(receiptData.payment.amount)}
                    </p>

                    <p className="receipt-line">
                        <strong>Payment Method:</strong>{" "}
                        {receiptData.payment.method || "Cash"}
                    </p>

                    <p className="receipt-line">
                        <strong>Payment Note:</strong>{" "}
                        {receiptData.payment.note || "N/A"}
                    </p>

                    <p className="receipt-line">
                        <strong>Total Sale Price:</strong>{" "}
                        Rs. {money(receiptData.sale.salePrice)}
                    </p>

                    <p className="receipt-line">
                        <strong>Total Paid (including this payment):</strong>{" "}
                        Rs. {money(
                            getPaid(receiptData.sale) +
                            Number(receiptData.payment.amount || 0)
                        )}
                    </p>

                    <p className="receipt-line">
                        <strong>Remaining Balance:</strong>{" "}
                        Rs. {money(receiptData.remainingBalance)}
                    </p>

                    <div style={{
                        marginTop: "60px",
                        display: "flex",
                        justifyContent: "space-between"
                    }}>

                        <div>
                            ____________________
                            <p>Customer Signature</p>
                        </div>

                        <div>
                            ____________________
                            <p>Authorized Signature</p>
                        </div>

                    </div>

                    <p style={{ textAlign: "center", marginTop: "40px" }}>
                        Thank you for choosing Bilal Motors!
                    </p>

                </div>

            )}

        </div>
    );
}

export default Sales;
