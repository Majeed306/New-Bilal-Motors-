export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

function isTokenExpired(token) {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return Boolean(payload.exp) && payload.exp * 1000 < Date.now();
  } catch {
    return false; // not a JWT: let the server decide
  }
}

export function getActiveUser() {
  const token = localStorage.getItem("token");
  const user = getStoredUser();

  if (!token || !user) return null;

  if (isTokenExpired(token)) {
    clearSession();
    return null;
  }

  return user;
}