
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL, BUSINESS } from "../config";
import { getStoredUser } from "../utils/auth";
import "./AdminDashboard.css";

function AdminDashboard() {
    const navigate = useNavigate();

    const user = getStoredUser();

    const [stats, setStats] = useState({
        totalCars: 0,
        totalCustomers: 0,
        availableCars: 0,
        soldCars: 0,
        stockCost: 0,
        stockAskingValue: 0,
        totalReceivable: 0,
        totalProfit: 0,
        overdueInstallments: 0,
        overdueAmount: 0
    });

    const money = (amount) =>
        `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchStats() {
            try {
                const token = localStorage.getItem("token");

                const response = await fetch(
                    `${API_BASE_URL}/dashboard/stats`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Unable to load statistics"
                    );
                }

                setStats(data);
                setError("");

            } catch (error) {
                console.error("Dashboard Error:", error);
                setError(error.message);

            } finally {
                setLoading(false);
            }
        }

        if (user?.role === "owner") {
            fetchStats();
        } else {
            setLoading(false);
        }
    }, []);

    if (!user || user.role !== "owner") {
        return (
            <div className="dashboard-denied">
                <h2>Access Denied</h2>
                <p>Only the owner can access this dashboard.</p>

                <button onClick={() => navigate("/login")}>
                    Go to Login
                </button>
            </div>
        );
    }

    return (
        <div className="admin-dashboard">

            <div className="dashboard-header">
                <h1>NEW BILAL MOTORS</h1>
                <h2>Owner Dashboard</h2>

                <p>
                    Welcome to NEW BILAL MOTORS Management System
                </p>

                <div className="business-info">
                    <p><strong>Owner:</strong> {BUSINESS.owner}</p>
                    <p><strong>Contact:</strong> {BUSINESS.phoneLocal}</p>
                    <p>
                        <strong>Address:</strong>{" "}
                        {BUSINESS.address}
                    </p>
                </div>
            </div>

            {error && (
                <p className="dashboard-error">
                    {error}
                </p>
            )}

            <h2>Business Overview</h2>

            <div className="dashboard-cards">

                <div className="dashboard-card">
                    <h3>Total Cars</h3>
                    <h2>{loading ? "..." : stats.totalCars}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Total Customers</h3>
                    <h2>{loading ? "..." : stats.totalCustomers}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Available Cars</h3>
                    <h2>{loading ? "..." : stats.availableCars}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Sold Cars</h3>
                    <h2>{loading ? "..." : stats.soldCars}</h2>
                </div>

            </div>

            <h2>Money Overview</h2>

            <div className="dashboard-cards">

                <div className="dashboard-card">
                    <h3>Still To Collect (Installments)</h3>
                    <h2>{loading ? "..." : money(stats.totalReceivable)}</h2>
                </div>

                <div className="dashboard-card">
                    <h3>Total Profit / Loss</h3>
                    <h2 className={stats.totalProfit < 0 ? "loss-text" : "profit-text"}>
                        {loading ? "..." : money(stats.totalProfit)}
                    </h2>
                </div>

                <div className="dashboard-card">
                    <h3>Overdue Installments</h3>
                    <h2>
                        {loading
                            ? "..."
                            : `${stats.overdueInstallments} (${money(stats.overdueAmount)})`}
                    </h2>
                </div>

                <div className="dashboard-card">
                    <h3>Unsold Stock Cost</h3>
                    <h2>{loading ? "..." : money(stats.stockCost)}</h2>
                </div>

            </div>

            <h2>Management Options</h2>

            <div className="dashboard-action-groups">
                <section className="dashboard-action-group">
                    <h3>Inventory</h3>
                    <div className="dashboard-action-buttons">
                        <button onClick={() => navigate("/add-car")}>
                            + Add New Car
                        </button>
                        <button onClick={() => navigate("/inventory")}>
                            Manage Inventory
                        </button>
                    </div>
                </section>

                <section className="dashboard-action-group">
                    <h3>Customers</h3>
                    <div className="dashboard-action-buttons">
                        <button onClick={() => navigate("/customers")}>
                            Customer Management
                        </button>
                        <button onClick={() => navigate("/customer-follow-ups")}>
                            Customer Follow-ups
                        </button>
                    </div>
                </section>

                <section className="dashboard-action-group">
                    <h3>Sales &amp; Payments</h3>
                    <div className="dashboard-action-buttons">
                        <button onClick={() => navigate("/sales")}>
                            Sales
                        </button>
                        <button onClick={() => navigate("/installment-reports")}>
                            Installment Reports
                        </button>
                        <button onClick={() => navigate("/payment-statements")}>
                            Customer Payment Statements
                        </button>
                        <button onClick={() => navigate("/installment-due-tracker")}>
                            Due Tracker
                        </button>
                        <button onClick={() => navigate("/receipt-history")}>
                            Receipt History
                        </button>
                    </div>
                </section>

            </div>

            <footer className="dashboard-footer">
                <h3>{BUSINESS.name}</h3>
                <p>Owner: {BUSINESS.owner}</p>
                <p>{BUSINESS.phoneLocal}</p>
                <p>{BUSINESS.address}</p>
                <p>© {new Date().getFullYear()} {BUSINESS.name}. All Rights Reserved.</p>
            </footer>

        </div>
    );
}

export default AdminDashboard;
