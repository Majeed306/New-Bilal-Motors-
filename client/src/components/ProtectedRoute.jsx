import { Navigate } from "react-router-dom";
import { getActiveUser } from "../utils/auth";

// Wrap owner-only pages. Visitors are sent to the login page and an expired
// session is cleared automatically. (The server still checks every request.)
function ProtectedRoute({ children, ownerOnly = true }) {
  const user = getActiveUser();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (ownerOnly && user.role !== "owner") {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
