import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, BUSINESS, resolveCarImageUrl } from "../config";

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");
const WhatsAppIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.2 1.6 6L.2 24l6.4-1.7a11.8 11.8 0 0 0 5.5 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.5-8.4ZM12.2 21.7c-1.7 0-3.4-.5-4.9-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.7 9.7 0 1 1 8.3 4.7Zm5.3-7.3c-.3-.2-1.7-.9-2-.9-.2-.1-.4-.2-.6.2s-.7.9-.9 1.1c-.1.2-.3.2-.6.1-.3-.2-1.2-.4-2.4-1.5-.9-.8-1.5-1.7-1.6-2-.2-.2 0-.4.1-.5l.4-.5.3-.5c.1-.2.1-.4 0-.6l-.9-2.1c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.6s1.2 3 1.4 3.2c.2.2 2.3 3.5 5.6 4.9.8.4 1.4.6 1.9.7.8.3 1.5.2 2 .1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.4Z" />
  </svg>
);

function CarPhotoGallery({ car }) {
  const urls = [
    ...(car.images || []).map((image) => image.url),
    car.imageUrl
  ].filter((url, index, all) => url && all.indexOf(url) === index)
    .map(resolveCarImageUrl);
  const [failed, setFailed] = useState([]);
  const available = urls.filter((url) => !failed.includes(url));

  const markFailed = (url) => setFailed((previous) => [...previous, url]);

  if (!available.length) {
    return (
      <div className="car-image-gallery no-photo">
        <div className="car-image-placeholder">
          <span>{urls.length ? "Photo unavailable" : "Add car photos in Inventory → Edit"}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="car-image-gallery has-photo">
      <img
        className="car-cover-image"
        src={available[0]}
        alt={`${car.company} ${car.model}`}
        loading="lazy"
        onError={() => markFailed(available[0])}
      />
      {available.length > 1 && (
        <div className="car-image-thumbnails">
          {available.slice(1).map((url, index) => (
            <img
              key={url}
              src={url}
              alt={`${car.company} ${car.model} photo ${index + 2}`}
              loading="lazy"
              onError={() => markFailed(url)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// PUBLIC page section: only available cars, only the asking price.
function Catalog() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [makeFilter, setMakeFilter] = useState("");
  const [modelFilter, setModelFilter] = useState("");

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

    return cars.filter((car) => {
      const matchesTerm = !term || `${car.company} ${car.model} ${car.year} ${car.registration || ""} ${car.mileage ?? ""} ${car.fuelType || ""} ${car.engineCc ?? ""} ${car.transmission || ""}`.toLowerCase().includes(term);
      return matchesTerm && (!makeFilter || car.company === makeFilter) && (!modelFilter || car.model === modelFilter);
    });
  }, [cars, search, makeFilter, modelFilter]);

  const makes = [...new Set(cars.map((car) => car.company).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const models = [...new Set(cars.filter((car) => !makeFilter || car.company === makeFilter).map((car) => car.model).filter(Boolean))].sort((a, b) => a.localeCompare(b));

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
        {visibleCars.map((car) => (
          <article className="car-card catalog-card" key={car._id}>
            <Link className="catalog-card-photo-link" to={`/cars/${car._id}`} aria-label={`View all photos and details for ${car.company} ${car.model}`}>
              <CarPhotoGallery key={car._id} car={car} />
            </Link>

            <h3 className="catalog-card-title">
              <Link to={`/cars/${car._id}`}>
              {car.company} {car.model}
              </Link>
            </h3>

            <div className="catalog-car-details">
              <span>{car.year}</span>
              {car.mileage != null && <span>{Number(car.mileage).toLocaleString("en-PK")} KM</span>}
              {car.fuelType && <span>{car.fuelType}</span>}
              {car.engineCc != null && <span>{Number(car.engineCc).toLocaleString("en-PK")} cc</span>}
              {car.transmission && <span>{car.transmission}</span>}
            </div>
            <p className="catalog-price">Rs. {money(car.askingPrice)}</p>

            <Link className="catalog-details-link" to={`/cars/${car._id}`}>
              View Details &amp; Photos
            </Link>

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
    </section>
  );
}

export default Catalog;
