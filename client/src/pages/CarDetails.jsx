import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ChevronLeft, ChevronRight, Home } from "lucide-react";
import { API_BASE_URL, BUSINESS, resolveCarImageUrl } from "../config";

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");

export default function CarDetails() {
  const { id } = useParams();
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState([]);

  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/cars`)
      .then((response) => {
        const found = response.data.find((item) => item._id === id);
        if (active) {
          setCar(found || null);
          setError(found ? "" : "This car is not available right now.");
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load this car. Please try again.");
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [id]);

  const photos = useMemo(() => car ? [
    ...(car.images || []).map((image) => image.url),
    car.imageUrl
  ].filter((url, index, all) => url && all.indexOf(url) === index).map(resolveCarImageUrl) : [], [car]);
  const workingPhotos = photos.filter((url) => !failedPhotos.includes(url));
  const activePhoto = workingPhotos[Math.min(selectedPhoto, workingPhotos.length - 1)];

  const markPhotoFailed = (url) => {
    setFailedPhotos((previous) => previous.includes(url) ? previous : [...previous, url]);
    setSelectedPhoto(0);
  };

  const waText = car
    ? `Assalam o Alaikum, I am interested in the ${car.year} ${car.company} ${car.model} listed at Rs. ${money(car.askingPrice)}.`
    : "Assalam o Alaikum, I am interested in a car from your website.";

  return (
    <main className="car-details-page">
      <div className="car-details-topbar">
        <Link className="car-back-button" to="/">
          <ArrowLeft size={18} aria-hidden="true" /> Back to Home
        </Link>
        <Link className="car-home-icon" to="/" aria-label="Home"><Home size={19} /></Link>
      </div>

      {loading && <p className="car-details-message">Loading car details…</p>}
      {!loading && error && (
        <section className="car-details-message">
          <h1>Car not found</h1>
          <p>{error}</p>
          <Link className="gold-btn" to="/">Back to Home</Link>
        </section>
      )}

      {!loading && car && (
        <article className="car-details-card">
          <section className="car-details-gallery" aria-label="Car photos">
            {activePhoto ? (
              <img
                className="car-details-main-photo"
                src={activePhoto}
                alt={`${car.company} ${car.model} photo ${selectedPhoto + 1}`}
                onError={() => markPhotoFailed(activePhoto)}
              />
            ) : (
              <div className="car-details-no-photo">No working photos are available for this car.</div>
            )}

            {workingPhotos.length > 1 && (
              <>
                <button className="gallery-arrow gallery-prev" type="button" aria-label="Previous photo" onClick={() => setSelectedPhoto((current) => (current - 1 + workingPhotos.length) % workingPhotos.length)}>
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button className="gallery-arrow gallery-next" type="button" aria-label="Next photo" onClick={() => setSelectedPhoto((current) => (current + 1) % workingPhotos.length)}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </>
            )}
          </section>

          {workingPhotos.length > 0 && (
            <div className="car-details-thumbnails" aria-label="Select a car photo">
              {workingPhotos.map((url, index) => (
                <button className={url === activePhoto ? "active" : ""} key={url} type="button" onClick={() => setSelectedPhoto(index)} aria-label={`Show photo ${index + 1}`}>
                  <img src={url} alt="" onError={() => markPhotoFailed(url)} />
                </button>
              ))}
            </div>
          )}

          <div className="car-details-content">
            <p className="car-details-eyebrow">AVAILABLE AT {BUSINESS.name}</p>
            <h1>{car.company} {car.model}</h1>
            <p className="car-details-price">Rs. {money(car.askingPrice)}</p>

            <h2>Car Details</h2>
            <dl className="car-spec-grid">
              <div><dt>Model Year</dt><dd>{car.year || "Not provided"}</dd></div>
              <div><dt>Mileage</dt><dd>{car.mileage != null ? `${Number(car.mileage).toLocaleString("en-PK")} KM` : "Not provided"}</dd></div>
              <div><dt>Fuel Type</dt><dd>{car.fuelType || "Not provided"}</dd></div>
              <div><dt>Engine Capacity</dt><dd>{car.engineCc != null ? `${Number(car.engineCc).toLocaleString("en-PK")} cc` : "Not provided"}</dd></div>
              <div><dt>Transmission</dt><dd>{car.transmission || "Not provided"}</dd></div>
            </dl>

            <a className="car-details-whatsapp" href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer">
              WhatsApp about this car
            </a>
            <Link className="car-back-button car-back-bottom" to="/">
              <ArrowLeft size={18} aria-hidden="true" /> Back to Home
            </Link>
          </div>
        </article>
      )}
    </main>
  );
}
