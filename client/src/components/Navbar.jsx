import { Link, NavLink, useNavigate } from "react-router-dom";
import { getActiveUser, clearSession } from "../utils/auth";

function Navbar() {
  const navigate = useNavigate();

  const user = getActiveUser();
  const isOwner = user?.role === "owner";

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <header className="bm-navbar">
      <div className="bm-navbar-container">
        {/* BRAND LOGO */}
        <Link to="/" className="bm-brand">
          <img
            src="/logo.png"
            alt="New Bilal Motors"
            className="bm-logo"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />

          <div className="bm-brand-text">
            <span>NEW BILAL</span>
            <strong>MOTORS</strong>
          </div>
        </Link>

        {/* NAVIGATION */}
        <nav className="bm-nav-links">
          <NavLink to="/" end>Home</NavLink>
          <a href="/#cars">Available Stock</a>
          <NavLink to="/contact">Contact</NavLink>

          {isOwner && (
            <NavLink to="/admin">Dashboard</NavLink>
          )}

        </nav>

        <div className="bm-account-menu">
          {user && <span className="bm-user">Hi, {user.name || "User"}</span>}
          {user ? (
            <button type="button" className="bm-logout" onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <>
              <NavLink to="/login" className="bm-login">Login</NavLink>
              <NavLink to="/register" className="bm-register">Register</NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
