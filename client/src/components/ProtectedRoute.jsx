import { Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { getActiveUser } from "../utils/auth";

// Wrap owner-only pages. Visitors are sent to the login page and an expired
// session is cleared automatically. (The server still checks every request.)
function ProtectedRoute({ children, ownerOnly = true }) {
  const location = useLocation();
  const [expired, setExpired] = useState(false);
  const user = getActiveUser();

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!getActiveUser()) setExpired(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  if (expired) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (ownerOnly && user.role !== "owner") {
    return <Navigate to="/" replace />;
  }
  if (!ownerOnly && user.role === "owner") {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

export default ProtectedRoute;
