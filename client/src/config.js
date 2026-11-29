// Set VITE_API_URL in client/.env when the API is hosted somewhere other than
// the local development server. The value may include a path prefix.
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

// Image records may contain the API's internal HTTP host (or an old localhost
// address). Rebuild GridFS URLs from the API host configured for this browser.
export const resolveCarImageUrl = (value) => {
  if (!value) return "";
  try {
    const savedUrl = new URL(value, API_BASE_URL);
    const route = savedUrl.pathname.match(/\/(cars\/[^/]+\/images\/[^/]+)$/);
    if (!route) return value;

    const apiUrl = new URL(API_BASE_URL);
    apiUrl.pathname = `${apiUrl.pathname.replace(/\/$/, "")}/${route[1]}`;
    apiUrl.search = savedUrl.search;
    return apiUrl.toString();
  } catch {
    return value;
  }
};

// Business details are kept in ONE place so they never disagree between pages.
export const BUSINESS = {
  name: "NEW BILAL MOTORS",
  owner: "Abdul Rasheed Pathan",
  phoneDisplay: "0333-1765130",
  phoneLocal: "03331765130",
  // International format without "+" for WhatsApp links
  whatsappNumber: "923331765130",
  address: "Jampour Road, Near Dasti Pump, Dera Ghazi Khan, Pakistan"
};
