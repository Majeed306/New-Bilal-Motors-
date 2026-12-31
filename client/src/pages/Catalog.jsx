import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, BUSINESS } from "../config";
import { getCarPhotoUrls, isDealershipLogoImage } from "../utils/carPhotos";
import { setPageMetadata } from "../utils/seo";

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");
const WhatsAppIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.2 1.6 6L.2 24l6.4-1.7a11.8 11.8 0 0 0 5.5 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.5-8.4ZM12.2 21.7c-1.7 0-3.4-.5-4.9-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.7 9.7 0 1 1 8.3 4.7Zm5.3-7.3c-.3-.2-1.7-.9-2-.9-.2-.1-.4-.2-.6.2s-.7.9-.9 1.1c-.1.2-.3.2-.6.1-.3-.2-1.2-.4-2.4-1.5-.9-.8-1.5-1.7-1.6-2-.2-.2 0-.4.1-.5l.4-.5.3-.5c.1-.2.1-.4 0-.6l-.9-2.1c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.6s1.2 3 1.4 3.2c.2.2 2.3 3.5 5.6 4.9.8.4 1.4.6 1.9.7.8.3 1.5.2 2 .1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.4Z" />
  </svg>
);

function CarPhotoGallery({ car }) {
  const urls = getCarPhotoUrls(car);
  const [failed, setFailed] = useState([]);
  const available = urls.filter((url) => !failed.includes(url));

  const markFailed = (url) => setFailed((previous) => [...previous, url]);

  if (!available.length) {
    return (
      <div className="car-image-gallery no-photo">
        <div className="car-image-placeholder">
         <span>{urls.length ? "Photo unavailable" : "Photo coming soon"}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="car-image-gallery has-photo" style={{ "--car-photo": `url("${available[0].replaceAll('"', "%22")}")` }}>
      <img
        className="car-cover-image"
        src={available[0]}
        alt={`${car.company} ${car.model}`}
        loading="lazy"
        onLoad={(event) => { if (isDealershipLogoImage(event.currentTarget)) markFailed(available[0]); }}
        onError={() => markFailed(available[0])}
      />
    </div>
  );
}

// PUBLIC page section: only available cars, only the asking price.
function Catalog() {
  const location = useLocation();
  useEffect(() => {
    if (location.pathname !== "/cars") return;
    setPageMetadata({
      title: "Used Cars for Sale in Dera Ghazi Khan | New Bilal Motors",
      description: "Explore available cars at New Bilal Motors, Dera Ghazi Khan. Search by make, model, year, price, fuel type, and transmission.",
      path: "/cars"
    });
  }, [location.pathname]);

  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [makeFilter, setMakeFilter] = useState("");
  const [modelFilter, setModelFilter] = useState("");
  const [fuelFilter, setFuelFilter] = useState("");
  const [transmissionFilter, setTransmissionFilter] = useState("");
  const [bodyFilter, setBodyFilter] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minYear, setMinYear] = useState("");
  const [maxYear, setMaxYear] = useState("");
  const [maxMileage, setMaxMileage] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [wishlistMessage, setWishlistMessage] = useState("");
  const [savedCarIds, setSavedCarIds] = useState(() => new Set());
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    axios.get(`${API_BASE_URL}/wishlist`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => setSavedCarIds(new Set((Array.isArray(data) ? data : []).map((car) => car._id))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (loading || location.hash !== "#about") return undefined;
    const timer = window.setTimeout(() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    return () => window.clearTimeout(timer);
  }, [loading, location.hash]);
  const addToWishlist = async (carId) => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
    try {
      if (savedCarIds.has(carId)) {
        await axios.delete(`${API_BASE_URL}/wishlist/${carId}`, { headers: { Authorization: `Bearer ${token}` } });
        setSavedCarIds((current) => { const next = new Set(current); next.delete(carId); return next; });
        setWishlistMessage("Removed from your wishlist");
      } else {
        await axios.post(`${API_BASE_URL}/wishlist/${carId}`, {}, { headers: { Authorization: `Bearer ${token}` } });
        setSavedCarIds((current) => new Set(current).add(carId));
        setWishlistMessage("Saved to your wishlist");
      }
    }
    catch (error) { setWishlistMessage(error.response?.data?.message || "Could not save this car"); }
  };

  useEffect(() => {
    async function loadCars() {
      try {
        const response = await axios.get(`${API_BASE_URL}/cars`);
        setCars(response.data.filter((car) => car.status === "Available"));
        setError("");
      } catch (err) {
        console.error("CATALOG ERROR:", err);
        setError("Unable to load cars right now. Please try again later.");
      } finally {
        setLoading(false);
      }
    }

    loadCars();
  }, []);

  const visibleCars = useMemo(() => {
    const term = search.trim().toLowerCase();
    const numericFilter = (value) => value.trim() !== "" && Number(value) > 0 ? Number(value) : null;
    const minPriceValue = numericFilter(minPrice), maxPriceValue = numericFilter(maxPrice);
    const minYearValue = numericFilter(minYear), maxYearValue = numericFilter(maxYear);
    const maxMileageValue = numericFilter(maxMileage);

    const filtered = cars.filter((car) => {
      const matchesTerm = !term || `${car.company} ${car.model} ${car.year} ${car.registration || ""} ${car.mileage ?? ""} ${car.fuelType || ""} ${car.engineCc ?? ""} ${car.transmission || ""}`.toLowerCase().includes(term);
      return matchesTerm && (!makeFilter || car.company === makeFilter) && (!modelFilter || car.model === modelFilter) && (!fuelFilter || car.fuelType === fuelFilter) && (!transmissionFilter || car.transmission === transmissionFilter) && (!bodyFilter || car.bodyType === bodyFilter) && (minPriceValue === null || Number(car.askingPrice) >= minPriceValue) && (maxPriceValue === null || Number(car.askingPrice) <= maxPriceValue) && (minYearValue === null || Number(car.year) >= minYearValue) && (maxYearValue === null || Number(car.year) <= maxYearValue) && (maxMileageValue === null || Number(car.mileage ?? Infinity) <= maxMileageValue);
    });
    if (sort === "price-low") return [...filtered].sort((a, b) => a.askingPrice - b.askingPrice);
    if (sort === "price-high") return [...filtered].sort((a, b) => b.askingPrice - a.askingPrice);
    if (sort === "year") return [...filtered].sort((a, b) => b.year - a.year);
    return filtered;
  }, [cars, search, makeFilter, modelFilter, fuelFilter, transmissionFilter, bodyFilter, minPrice, maxPrice, minYear, maxYear, maxMileage, sort]);

  const makes = [...new Set(cars.map((car) => car.company).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const models = [...new Set(cars.filter((car) => !makeFilter || car.company === makeFilter).map((car) => car.model).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const pageCount = Math.max(1, Math.ceil(visibleCars.length / pageSize));
  const paginatedCars = visibleCars.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => { setPage(1); }, [search, makeFilter, modelFilter, fuelFilter, transmissionFilter, bodyFilter, minPrice, maxPrice, minYear, maxYear, maxMileage, sort]);

  const whatsappLink = (car) => {
    const text = `Assalam o Alaikum, I am interested in the ${car.year} ${car.company} ${car.model} listed at Rs. ${money(car.askingPrice)}.`;
    return `https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(text)}`;
  };

  return (
    <section className="inventory" id="cars">
      <a className="catalog-whatsapp-float" href={`https://wa.me/${BUSINESS.whatsappNumber}`} target="_blank" rel="noreferrer" aria-label={`Chat with ${BUSINESS.name} on WhatsApp`}>
        <WhatsAppIcon size={28} />
      </a>
      <h1>Available Cars</h1>
      <p>Quality vehicles available now at {BUSINESS.name}. <strong>{loading ? "Loading…" : `${cars.length} car${cars.length === 1 ? "" : "s"} available`}</strong></p>
      {wishlistMessage && <p role="status">{wishlistMessage}</p>}

      <div className="form-box catalog-search">
        <input
          type="search"
          placeholder="Search make, model, year, registration or keyword"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Filter by make" value={makeFilter} onChange={(e) => { setMakeFilter(e.target.value); setModelFilter(""); }}>
          <option value="">All Makes ({cars.length})</option>
          {makes.map((make) => <option key={make} value={make}>{make} ({cars.filter((car) => car.company === make).length})</option>)}
        </select>
        <select aria-label="Filter by model" value={modelFilter} onChange={(e) => setModelFilter(e.target.value)}>
          <option value="">All Models ({cars.filter((car) => !makeFilter || car.company === makeFilter).length})</option>
          {models.map((model) => <option key={model} value={model}>{model} ({cars.filter((car) => car.model === model && (!makeFilter || car.company === makeFilter)).length})</option>)}
        </select>
        <select aria-label="Filter by fuel" value={fuelFilter} onChange={(e) => setFuelFilter(e.target.value)}><option value="">All fuel types</option>{[...new Set(cars.map((car) => car.fuelType).filter(Boolean))].sort().map((fuel) => <option key={fuel}>{fuel}</option>)}</select>
        <select aria-label="Filter by transmission" value={transmissionFilter} onChange={(e) => setTransmissionFilter(e.target.value)}><option value="">All transmissions</option>{[...new Set(cars.map((car) => car.transmission).filter(Boolean))].sort().map((value) => <option key={value}>{value}</option>)}</select>
        <select aria-label="Sort cars" value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">Newest listings</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="year">Newest model year</option></select>
        <input aria-label="Minimum price" type="number" min="0" placeholder="Min price (Rs.)" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
        <input aria-label="Maximum price" type="number" min="0" placeholder="Max price (Rs.)" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
        <input aria-label="Minimum model year" type="number" placeholder="Year from" value={minYear} onChange={(event) => setMinYear(event.target.value)} />
        <input aria-label="Maximum model year" type="number" placeholder="Year to" value={maxYear} onChange={(event) => setMaxYear(event.target.value)} />
        <select aria-label="Filter by body type" value={bodyFilter} onChange={(event) => setBodyFilter(event.target.value)}><option value="">All body types</option>{[...new Set(cars.map((car) => car.bodyType).filter(Boolean))].sort().map((value) => <option key={value}>{value}</option>)}</select>
        <input aria-label="Maximum mileage" type="number" min="0" placeholder="Max mileage (KM)" value={maxMileage} onChange={(event) => setMaxMileage(event.target.value)} />
      </div>

      {loading && <p>Loading cars...</p>}
      {error && <p>{error}</p>}

      {!loading && !error && visibleCars.length === 0 && (
        <p>
          {cars.length === 0
            ? "No cars are listed right now. Please call us for the latest stock."
            : "No cars match your search."}
        </p>
      )}

      <div className="catalog-grid">
        {paginatedCars.map((car) => (
          <article className="car-card catalog-card" key={car._id}>
            <Link className="catalog-card-photo-link" to={`/cars/${car._id}`} aria-label={`View all photos and details for ${car.company} ${car.model}`}>
              <CarPhotoGallery key={car._id} car={car} />
            </Link>

            <h3 className="catalog-card-title">
              <Link to={`/cars/${car._id}`}>
              {car.company} {car.model}
              </Link>
            </h3>
            {car.featured && <span className="catalog-featured-badge">Featured</span>}

            <div className="catalog-car-details">
              <span>{car.year}</span>
              {car.mileage != null && <span>{Number(car.mileage).toLocaleString("en-PK")} KM</span>}
              {car.fuelType && <span>{car.fuelType}</span>}
              {car.engineCc != null && <span>{Number(car.engineCc).toLocaleString("en-PK")} cc</span>}
              {car.transmission && <span>{car.transmission}</span>}
            </div>
            <p className="catalog-price">Rs. {money(car.askingPrice)}</p>

            <Link className="catalog-details-link" to={`/cars/${car._id}`} state={{ fromBrowse: true }}>
              View Details &amp; Photos
            </Link>
            <div className="catalog-card-tools"><button className={`catalog-wishlist-button${savedCarIds.has(car._id) ? " is-saved" : ""}`} type="button" aria-pressed={savedCarIds.has(car._id)} onClick={() => addToWishlist(car._id)}><span aria-hidden="true">{savedCarIds.has(car._id) ? "♥" : "♡"}</span> {savedCarIds.has(car._id) ? "Saved" : "Add to wishlist"}</button></div>

            <a
              className="gold-btn"
              href={whatsappLink(car)}
              target="_blank"
              rel="noreferrer"
            >
              <WhatsAppIcon size={18} /> <span>WhatsApp about this car</span>
            </a>
          </article>
        ))}
      </div>
      {!loading && !error && visibleCars.length > pageSize && <nav className="catalog-pagination" aria-label="Car listing pages">
        <button type="button" onClick={() => { setPage((current) => Math.max(1, current - 1)); document.getElementById("cars")?.scrollIntoView({ behavior: "smooth" }); }} disabled={page === 1} aria-label="Previous page">← Previous</button>
        <span>Page {page} of {pageCount} · {visibleCars.length} cars</span>
        <button type="button" onClick={() => { setPage((current) => Math.min(pageCount, current + 1)); document.getElementById("cars")?.scrollIntoView({ behavior: "smooth" }); }} disabled={page >= pageCount} aria-label="Next page">Next →</button>
      </nav>}
    </section>
  );
}

export default Catalog;
