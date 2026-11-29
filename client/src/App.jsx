import { Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Catalog from "./pages/Catalog";
import CarDetails from "./pages/CarDetails";
import Contact from "./pages/Contact";
import Inventory from "./pages/Inventory";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AdminDashboard from "./pages/AdminDashboard";
import AddCar from "./pages/AddCar";
import Customers from "./pages/Customers";
import Sales from "./pages/Sales";
import InstallmentReports from "./pages/InstallmentReports";
import PaymentStatements from "./pages/PaymentStatements";
import ReceiptHistory from "./pages/ReceiptHistory";
import InstallmentDueTracker from "./pages/InstallmentDueTracker";
import CustomerFollowUps from "./pages/CustomerFollowUps";
import { BUSINESS } from "./config";

import "./App.css";

const ownerPageTitles = {
  "/inventory": "Car Inventory", "/add-car": "Add New Car", "/customers": "Customer Management",
  "/sales": "Sales", "/installment-reports": "Installment Reports", "/payment-statements": "Payment Statements",
  "/receipt-history": "Receipt History", "/installment-due-tracker": "Due Tracker", "/customer-follow-ups": "Customer Follow-ups"
};

function OwnerPageNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const title = ownerPageTitles[path] || (path.startsWith("/edit-car/") ? "Edit Car" : "");
  if (!title || path === "/admin") return null;
  return <div className="owner-page-nav"><div className="owner-page-nav-current"><div><Link to="/admin">Dashboard</Link><span> / </span><strong>{title}</strong></div><button type="button" onClick={() => navigate("/admin")}>← back</button></div></div>;
}

function Footer() {
  return (
    <footer>
      <h2>{BUSINESS.name}</h2>
      <p>{BUSINESS.address}</p>
      <p>
        Owner: {BUSINESS.owner} | Contact:{" "}
        <a href={`tel:${BUSINESS.phoneLocal}`}>{BUSINESS.phoneDisplay}</a>
      </p>
      <p>© {new Date().getFullYear()} {BUSINESS.name}</p>
    </footer>
  );
}

function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="gold-text">WELCOME TO {BUSINESS.name}</p>

          <h1>
            Find Your <span>Dream Car</span>
          </h1>

          <p>
            Buy and sell quality cars with confidence. Dera Ghazi Khan,
            Pakistan.
          </p>

          <a href="#cars" className="gold-btn">
            View Available Cars
          </a>
        </div>

        <div className="hero-banner-stage" role="img" aria-label="Quality vehicles available at New Bilal Motors">
          {Array.from({ length: 9 }, (_, index) => (
            <span
              className="hero-banner-slice"
              key={index}
              style={{
                left: `${(index * 100) / 9}%`,
                backgroundPositionX: `${index * 12.5}%`,
                animationDelay: `${index * 75}ms`
              }}
            />
          ))}
        </div>
      </section>

      <Catalog />
      <Footer />
    </>
  );
}

function NotFound() {
  return (
    <div className="dashboard-denied">
      <h2>Page not found</h2>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className="gold-btn">Go to Home</Link>
    </div>
  );
}

const owner = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

function App() {
  return (
    <div>
      <Navbar />
      <OwnerPageNav />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cars/:id" element={<CarDetails />} />
        <Route
          path="/contact"
          element={
            <>
              <Contact />
              <Footer />
            </>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Owner-only pages */}
        <Route path="/admin" element={owner(<AdminDashboard />)} />
        <Route path="/inventory" element={owner(<Inventory />)} />
        <Route path="/add-car" element={owner(<AddCar />)} />
        <Route path="/edit-car/:id" element={owner(<AddCar />)} />
        <Route path="/customers" element={owner(<Customers />)} />
        <Route path="/sales" element={owner(<Sales />)} />
        <Route
          path="/installment-reports"
          element={owner(<InstallmentReports />)}
        />
        <Route
          path="/payment-statements"
          element={owner(<PaymentStatements />)}
        />
        <Route path="/receipt-history" element={owner(<ReceiptHistory />)} />
        <Route
          path="/installment-due-tracker"
          element={owner(<InstallmentDueTracker />)}
        />
        <Route
          path="/customer-follow-ups"
          element={owner(<CustomerFollowUps />)}
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default App;
