import { Routes, Route, Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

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
import CustomerAccount from "./pages/CustomerAccount";
import ClientReviews from "./components/ClientReviews";
import ReviewManagement from "./pages/ReviewManagement";
import FinancialAudit from "./pages/FinancialAudit";
import Wishlist from "./pages/Wishlist";
import PurchaseRequests from "./pages/PurchaseRequests";
import CustomerFollowUps from "./pages/CustomerFollowUps";
import OwnerSettings from "./pages/OwnerSettings";
import Reports from "./pages/Reports";
import Enquiries from "./pages/Enquiries";
import Notifications from "./pages/Notifications";
import OwnerMessages from "./pages/OwnerMessages";
import { API_BASE_URL, BUSINESS } from "./config";
import { getActiveUser } from "./utils/auth";
import { setPageMetadata } from "./utils/seo";

import "./App.css";
import "./template109.css";

const ownerPageTitles = {
  "/inventory": "Car Inventory", "/add-car": "Add New Car", "/customers": "Customer Management",
  "/sales": "Sales", "/purchase-requests": "Purchase Requests", "/installment-reports": "Installment Reports", "/payment-statements": "Payment Statements",
  "/receipt-history": "Receipt History", "/installment-due-tracker": "Due Tracker", "/customer-follow-ups": "Customer Follow-ups", "/reports": "Reports", "/financial-audit": "Financial Audit", "/settings": "Settings", "/enquiries": "Customer Enquiries", "/notifications": "Notifications", "/messages": "Messages"
};

function OwnerSidebar({ path, navigate, user }) {
  const [collapsed, setCollapsed] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  useEffect(() => {
    let active = true;
    const loadCount = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/purchase-requests/inbox/unread-count`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setMessageCount(Number(data.unreadCount || 0));
      } catch { /* The inbox can retry on the next poll. */ }
    };
    loadCount();
    const timer = window.setInterval(loadCount, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const items = [
    ["⌂", "Dashboard", "/admin"], ["♧", "Notifications", "/notifications"], ["▣", "Inventory Management", "/inventory"], ["＋", "Add New Car", "/add-car"],
    ["♙", "Customer Management", "/customers"], ["✉", "Customer Enquiries", "/enquiries"], ["✉", "Messages", "/messages"], ["↗", "Sales Management", "/sales"], ["▣", "Purchase Requests", "/purchase-requests"],
    ["◷", "Installment Reports", "/installment-reports"], ["▧", "Payment Statements", "/payment-statements"],
    ["▤", "Receipt History", "/receipt-history"], ["◉", "Due Tracker", "/installment-due-tracker"], ["⌕", "Customer Follow-ups", "/customer-follow-ups"],
    ["▥", "Reports", "/reports"], ["⚙", "Settings", "/settings"]
  ];
  const activePath = path.startsWith("/edit-car/") ? "/inventory" : path;

  return (
    <aside className={`dashboard-sidebar${collapsed ? " is-collapsed" : ""}`}>
      <button type="button" className="dashboard-sidebar-toggle" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? "›" : "‹"}</button>
      <span className="dashboard-sidebar-label">OWNER OFFICE</span>
      <nav aria-label="Owner dashboard">
        {items.map(([icon, label, destination]) => <button key={destination} type="button" className={activePath === destination ? "active" : ""} aria-current={activePath === destination ? "page" : undefined} title={collapsed ? `${label}${destination === "/messages" && messageCount ? ` (${messageCount} unread)` : ""}` : undefined} onClick={() => navigate(destination)}><span className="dashboard-sidebar-icon" aria-hidden="true">{icon}</span><span className="dashboard-sidebar-link-label">{label}</span>{destination === "/messages" && messageCount > 0 && <span className="dashboard-sidebar-message-badge" aria-label={`${messageCount} unread messages`}>{messageCount > 99 ? "99+" : messageCount}</span>}</button>)}
      </nav>
    </aside>
  );
}

function Footer() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getActiveUser();

  const goToSection = (id) => (event) => {
    event.preventDefault();
    if (location.pathname !== "/") {
      navigate({ pathname: "/", hash: `#${id}` });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };
  const goHome = (event) => {
    if (location.pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="bm-site-footer">
      <div className="bm-footer-main">
        <section className="bm-footer-brand">
          <Link to="/" className="bm-footer-logo" aria-label={`${BUSINESS.name} home`}>
            <img src="/logo-mark.png" alt="" />
            <span className="bm-brand-text"><span>New Bilal</span><strong>Motors</strong></span>
          </Link>
          <p>Find your next car with a local team you can call, message, or visit.</p>
          <a className="bm-footer-whatsapp" href={`https://wa.me/${BUSINESS.whatsappNumber}`} target="_blank" rel="noreferrer">Chat with us on WhatsApp <span aria-hidden="true">&#8599;</span></a>
        </section>

        <nav className="bm-footer-links" aria-label="Footer navigation">
          <h2>Explore</h2>
          <Link to="/" onClick={goHome}>Home</Link>
          <a href="/#cars" onClick={goToSection("cars")}>Available cars</a>
          <a href="/#about" onClick={goToSection("about")}>About us</a>
          <Link to="/contact">Contact</Link>
        </nav>

        <section className="bm-footer-contact">
          <h2>Visit or call</h2>
          <a href={`tel:${BUSINESS.phoneLocal}`}>{BUSINESS.phoneDisplay}</a>
          <a href={BUSINESS.mapUrl} target="_blank" rel="noreferrer">{BUSINESS.address}</a>
        </section>

        <nav className="bm-footer-account" aria-label="Account links">
          <h2>{user?.role === "owner" ? "Owner office" : user?.role === "customer" ? "Customer account" : "Your account"}</h2>
          {user?.role === "owner" ? <>
            <Link to="/admin">Dashboard</Link><Link to="/inventory">Inventory</Link><Link to="/sales">Sales</Link><Link to="/reviews">Reviews</Link>
          </> : user?.role === "customer" ? <Link to="/my-account">My account</Link> : <>
            <Link to="/login">Login</Link><Link to="/register">Register</Link>
          </>}
        </nav>
      </div>

      <div className="bm-footer-bottom">
        <span>&copy; {new Date().getFullYear()} {BUSINESS.name}. All rights reserved.</span>
      </div>
    </footer>
  );
}

function RouteScrollReset() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, hash]);
  return null;
}

function Home() {
  useEffect(() => {
    setPageMetadata({
      title: "Car Showroom & Used Cars in Dera Ghazi Khan | New Bilal Motors",
      description: "Looking for a car showroom in Dera Ghazi Khan? Explore available used cars, compare details, and contact New Bilal Motors on Jampur Road.",
      path: "/"
    });
  }, []);

  return (
    <main className="bm-site-home">
      <section className="bm-public-hero">
        <div className="bm-public-hero-shade" />
        <div className="bm-public-hero-content">
          <span className="bm-public-eyebrow">NEW BILAL MOTORS · DERA GHAZI KHAN</span>
          <h1>Cars for sale in<br /><em>Dera Ghazi Khan.</em></h1>
          <p>Visit New Bilal Motors on Jampur Road to explore our current stock, compare car details, and speak with our team.</p>
          <div className="bm-public-hero-actions">
            <a href="#cars" className="bm-public-button">Browse available cars <span aria-hidden="true">↗</span></a>
            <a href={`https://wa.me/${BUSINESS.whatsappNumber}`} target="_blank" rel="noreferrer" className="bm-public-text-link">Chat on WhatsApp</a>
          </div>
        </div>
        <div className="bm-public-hero-caption"><span>PRE-OWNED &amp; NEW VEHICLES</span><span>DG KHAN · PAKISTAN</span></div>
      </section>

      <section className="bm-public-points" aria-label="Shopping at New Bilal Motors">
        <article><span>01</span><div><strong>Browse real stock</strong><p>Listings are connected to our current inventory.</p></div></article>
        <article><span>02</span><div><strong>See the details</strong><p>Photos, specifications, and asking price on every listing.</p></div></article>
        <article><span>03</span><div><strong>Talk to our team</strong><p>Ask about a car or arrange a showroom visit.</p></div></article>
      </section>

      <Catalog />

      <section className="bm-public-about" id="about">
        <div><span className="bm-public-eyebrow">A LOCAL DEALERSHIP YOU CAN VISIT</span><h2>Good cars.<br /><em>Clear conversations.</em></h2></div>
        <p>New Bilal Motors helps drivers find a vehicle that fits their needs and budget. Browse our current stock, compare the details, and contact our team to arrange a visit near Dasti Pump on Jampur Road.</p>
        <a href="/contact" className="bm-public-outline-button">Visit our Dera Ghazi Khan showroom <span aria-hidden="true">↗</span></a>
        <img className="bm-about-image" src="/why-choose-fortuner.png" alt="A vehicle displayed at New Bilal Motors" loading="lazy" />
      </section>
      <ClientReviews />
    </main>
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
  const location = useLocation();
  const navigate = useNavigate();
  const user = getActiveUser();
  const isOwnerRoute = location.pathname === "/admin" || location.pathname in ownerPageTitles || location.pathname.startsWith("/edit-car/");
  const showOwnerSidebar = user?.role === "owner" && isOwnerRoute;

  return (
    <div className="app-shell">
      <RouteScrollReset />
      <Navbar />
      <main className={`app-main${showOwnerSidebar ? " app-main-owner" : ""}`}>
      <div className={showOwnerSidebar ? "owner-layout" : ""}>
      {showOwnerSidebar && <OwnerSidebar path={location.pathname} navigate={navigate} user={user} />}
      <div className={showOwnerSidebar ? "owner-route-content" : ""}>
      <Routes>
        <Route path="/" element={user?.role === "owner" ? <Navigate to="/admin" replace /> : <Home />} />
        <Route path="/cars" element={<Catalog />} />
        <Route path="/cars/:id" element={<CarDetails />} />
        <Route path="/contact" element={<Contact />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/my-account" element={<ProtectedRoute ownerOnly={false}><CustomerAccount /></ProtectedRoute>} />
        <Route path="/wishlist" element={<ProtectedRoute ownerOnly={false}><Wishlist /></ProtectedRoute>} />
        <Route path="/reviews" element={owner(<ReviewManagement />)} />
        <Route path="/financial-audit" element={owner(<FinancialAudit />)} />
        <Route path="/settings" element={owner(<OwnerSettings />)} />
        <Route path="/reports" element={owner(<Reports />)} />
        <Route path="/enquiries" element={owner(<Enquiries />)} />
        <Route path="/notifications" element={owner(<Notifications />)} />
        <Route path="/messages" element={owner(<OwnerMessages />)} />

        {/* Owner-only pages */}
        <Route path="/admin" element={owner(<AdminDashboard />)} />
        <Route path="/inventory" element={owner(<Inventory />)} />
        <Route path="/add-car" element={owner(<AddCar />)} />
        <Route path="/edit-car/:id" element={owner(<AddCar />)} />
        <Route path="/customers" element={owner(<Customers />)} />
        <Route path="/sales" element={owner(<Sales />)} />
        <Route path="/purchase-requests" element={owner(<PurchaseRequests />)} />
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
        <Route path="/customer-follow-ups" element={owner(<CustomerFollowUps />)} />

        <Route path="*" element={<NotFound />} />
      </Routes>
      </div>
      </div>
      </main>
      {!showOwnerSidebar && <Footer />}
    </div>
  );
}

export default App;
