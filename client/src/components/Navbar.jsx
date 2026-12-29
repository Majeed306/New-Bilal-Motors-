import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { getActiveUser, clearSession } from "../utils/auth";
import { API_BASE_URL } from "../config";
import { Bell, ShieldCheck } from "lucide-react";

const relativeTime = (value) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [customerUnreadCount, setCustomerUnreadCount] = useState(0);
  const headerRef = useRef(null);
  const user = getActiveUser();
  const isOwner = user?.role === "owner";

  useEffect(() => {
    if (!isOwner) return undefined;
    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/notifications`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
        if (!response.ok) return;
        const data = await response.json();
        if (!active) return;
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setUnreadCount(Number(data.unreadCount || 0));
      } catch { /* Notification center can retry on the next page load. */ }
    };
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [isOwner]);

  useEffect(() => {
    if (user?.role !== "customer") return undefined;
    let active = true;
    const loadCustomerMessages = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/purchase-requests/mine`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
        if (!response.ok) return;
        const rows = await response.json();
        const count = rows.reduce((total, row) => total + (row.messages || []).filter((item) => item.senderRole === "owner" && !item.readByCustomerAt).length + (!row.messages?.length && row.ownerNote ? 1 : 0), 0);
        if (active) setCustomerUnreadCount(count);
      } catch { /* Customer inbox can retry on the next poll. */ }
    };
    loadCustomerMessages();
    const timer = window.setInterval(loadCustomerMessages, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.role]);

  useEffect(() => {
    setOpen(false);
    if (location.pathname === "/" && location.hash) {
      requestAnimationFrame(() => {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!headerRef.current?.contains(event.target)) setNotificationsOpen(false);
    };
    const closeOnEscape = (event) => { if (event.key === "Escape") setNotificationsOpen(false); };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationsOpen]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);
  const goHome = (event) => {
    closeMenu();
    if (!isOwner && location.pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    }
  };
  const toggleNotifications = () => {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
  };
  const markNotificationRead = async (notification) => {
    if (notification.readAt) return;
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/${notification._id}/read`, { method: "PATCH", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update notification");
      setNotifications((rows) => rows.map((row) => row._id === notification._id ? data.notification : row));
      setUnreadCount(Number(data.unreadCount || 0));
    } catch (error) { console.error("MARK NOTIFICATION READ ERROR:", error); }
  };
  const markAllNotificationsRead = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/read-all`, { method: "PATCH", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      if (!response.ok) throw new Error("Unable to mark notifications as read");
      const now = new Date().toISOString();
      setNotifications((rows) => rows.map((row) => ({ ...row, readAt: row.readAt || now })));
      setUnreadCount(0);
    } catch (error) { console.error("MARK ALL NOTIFICATIONS READ ERROR:", error); }
  };
  const openNotification = async (notification) => {
    await markNotificationRead(notification);
    setNotificationsOpen(false);
    navigate(notification.link || "/notifications");
  };
  const goToSection = (id) => (event) => {
    event.preventDefault();
    closeMenu();
    if (location.pathname !== "/") {
      navigate({ pathname: "/", hash: `#${id}` });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLogout = async () => {
    const token = localStorage.getItem("token");
    try {
      if (token) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 2000);
        try {
          await fetch(`${API_BASE_URL}/auth/logout`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          });
        } finally {
          window.clearTimeout(timeout);
        }
      }
    } catch {
      // Always clear the local session even when the API is unreachable.
    }
    clearSession();
    closeMenu();
    navigate("/login", { replace: true });
  };

  return (
    <header className={`bm-navbar${isOwner ? " bm-owner-navbar" : ""}`} ref={headerRef}>
      <div className="bm-navbar-container">
        <Link to={isOwner ? "/admin" : "/"} className="bm-brand" onClick={goHome} aria-label={isOwner ? "Owner dashboard" : "New Bilal Motors home"}>
          <img src="/navbar-logo.png" alt="" className="bm-logo" />
          <span className="bm-navbar-brand-name"><span>NEW BILAL</span><strong>MOTORS</strong></span>
          {isOwner && <span className="bm-admin-panel-badge"><ShieldCheck size={14} /> Admin Panel</span>}
        </Link>

        {!isOwner && <button
          type="button"
          className="bm-menu-toggle"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="bm-primary-menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span aria-hidden="true">{open ? "×" : "☰"}</span>
        </button>}

        <div id="bm-primary-menu" className={`bm-menu${open ? " open" : ""}`}>
          {!isOwner && <nav className="bm-nav-links" aria-label="Customer navigation">
            <NavLink to="/" end onClick={goHome}>Home</NavLink>
            <a href="/#cars" onClick={goToSection("cars")}>Browse Cars</a>
            <a href="/#about" onClick={goToSection("about")}>About Us</a>
            <NavLink to="/contact" onClick={closeMenu}>Contact Us</NavLink>
            {user?.role === "customer" && <><NavLink to="/my-account" onClick={closeMenu}>My Account{customerUnreadCount > 0 && <span className="bm-account-unread-badge" aria-label={`${customerUnreadCount} new messages`}>{customerUnreadCount > 99 ? "99+" : customerUnreadCount}</span>}</NavLink><NavLink to="/wishlist" onClick={closeMenu}>♡ Wishlist</NavLink></>}
            {!user && <NavLink to="/login" onClick={closeMenu}>♡ Wishlist</NavLink>}
          </nav>}

          <div className="bm-account-menu">
            {isOwner && <div className="bm-notification-wrap">
              <button type="button" className="bm-notification-button" onClick={toggleNotifications} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={notificationsOpen}>
                <Bell size={20} />{unreadCount > 0 && <span className="bm-notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}
              </button>
              {notificationsOpen && <section className="bm-notification-popover" aria-label="Notifications">
                <header><div><strong>Notifications</strong><small>{unreadCount} Unread</small></div><button type="button" onClick={markAllNotificationsRead} disabled={!unreadCount}>Mark all as read</button></header>
                <p className="bm-notification-subtitle">Recent alerts and updates</p>
                {notifications.length ? <ul>{notifications.slice(0, 6).map((item) => <li key={item._id} className={item.readAt ? "is-read" : "is-unread"}>
                  <button type="button" className="bm-notification-open" onClick={() => openNotification(item)}><strong>{item.title}</strong><span>{item.message}</span><time>{relativeTime(item.createdAt)} · {new Date(item.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}</time></button>
                  <div className="bm-notification-row-actions">{!item.readAt && <span className="bm-notification-new">New</span>}<button type="button" onClick={() => markNotificationRead(item)}>{item.readAt ? "Read" : "Mark as read"}</button></div>
                </li>)}</ul> : <p className="bm-notification-empty">No notifications yet.</p>}
                <Link className="bm-notification-view-all" to="/notifications" onClick={() => setNotificationsOpen(false)}>View All Notifications</Link>
              </section>}
            </div>}
            {user ? <>
              <span className="bm-user" title={user.name}>Hi, {user.name || "User"}</span>
              <button type="button" className="bm-logout" onClick={handleLogout}>Logout</button>
            </> : <>
              <NavLink to="/login" className="bm-login" onClick={closeMenu}>Login</NavLink>
              <NavLink to="/register" className="bm-register" onClick={closeMenu}>Create account</NavLink>
            </>}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
