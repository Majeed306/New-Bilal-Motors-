// Override VITE_API_URL when deploying the API somewhere other than Vercel.
const defaultApiUrl = import.meta.env.PROD
  ? "https://new-bilal-motors-api.vercel.app/api"
  : "http://localhost:5000/api";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || defaultApiUrl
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
  address: "Jampur Rd, near Dasti Pump, Dera Ghazi Khan, 32200, Pakistan",
  mapLatitude: 30.0222771,
  mapLongitude: 70.6438738,
  mapUrl: "https://www.google.com/maps/place/New+Bilal+Motors,+Dera+ghazi+Khan/@30.022568,70.643725,17z/data=!4m6!3m5!1s0x393ab115b9e20f43:0xf3b82476c4bca543!8m2!3d30.0222771!4d70.6438738!16s%2Fg%2F11nv04889r"
};
