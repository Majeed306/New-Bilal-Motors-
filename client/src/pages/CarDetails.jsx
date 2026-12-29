import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, ChevronLeft, ChevronRight, Home } from "lucide-react";
import { API_BASE_URL, BUSINESS } from "../config";
import { getCarPhotoUrls, isDealershipLogoImage } from "../utils/carPhotos";

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");

export default function CarDetails() {
  const { id } = useParams();
  const browseDestination = "/#cars";
  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState([]);
  const [purchaseMessage, setPurchaseMessage] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [customerMessage, setCustomerMessage] = useState("");

  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/cars/${id}`)
      .then((response) => { if (active) { setCar(response.data || null); setError(""); } })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load this car. Please try again.");
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [id]);

  const photos = getCarPhotoUrls(car);
  const workingPhotos = photos.filter((url) => !failedPhotos.includes(url));
  const activePhoto = workingPhotos[Math.min(selectedPhoto, workingPhotos.length - 1)];

  const markPhotoFailed = (url) => {
    setFailedPhotos((previous) => previous.includes(url) ? previous : [...previous, url]);
    setSelectedPhoto(0);
  };

  async function submitPurchaseRequest(event) {
    event.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) { setPurchaseMessage("Please log in as a customer before sending a purchase request."); return; }
    setRequesting(true); setPurchaseMessage("");
    try {
      await axios.post(`${API_BASE_URL}/purchase-requests`, { carId: car._id, paymentType: "Cash", customerMessage }, { headers: { Authorization: `Bearer ${token}` } });
      setPurchaseMessage("Purchase request sent. You can follow its status in your account.");
      setCustomerMessage("");
    } catch (requestError) { setPurchaseMessage(requestError.response?.data?.message || "Unable to send purchase request."); }
    finally { setRequesting(false); }
  }

  const waText = car
    ? `Assalam o Alaikum, I am interested in the ${car.year} ${car.company} ${car.model} listed at Rs. ${money(car.askingPrice)}.`
    : "Assalam o Alaikum, I am interested in a car from your website.";

  return (
    <main className="car-details-page">
      <div className="car-details-topbar">
        <Link className="car-back-button" to={browseDestination}>
          <ArrowLeft size={18} aria-hidden="true" /> Back to Browse Cars
        </Link>
        <Link className="car-home-icon" to="/#cars" aria-label="Browse cars"><Home size={19} /></Link>
      </div>

      {loading && <p className="car-details-message">Loading car details…</p>}
      {!loading && error && (
        <section className="car-details-message">
          <h1>Car not found</h1>
          <p>{error}</p>
          <Link className="gold-btn" to="/#cars">Back to Browse Cars</Link>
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
                onLoad={(event) => { if (isDealershipLogoImage(event.currentTarget)) markPhotoFailed(activePhoto); }}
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
                  <img src={url} alt="" onLoad={(event) => { if (isDealershipLogoImage(event.currentTarget)) markPhotoFailed(url); }} onError={() => markPhotoFailed(url)} />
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
              <div><dt>Body type</dt><dd>{car.bodyType || "Not provided"}</dd></div>
              <div><dt>Color</dt><dd>{car.color || "Not provided"}</dd></div>
              <div><dt>Condition</dt><dd>{car.condition || "Not provided"}</dd></div>
            </dl>
            {car.description && <p className="car-details-description">{car.description}</p>}

            <form className="car-purchase-request" onSubmit={submitPurchaseRequest}>
              <h2>Request to buy this car</h2>
              <div className="cash-request-summary"><strong>Asking price</strong><span>Rs. {money(car.askingPrice)}</span></div>
              <label>Your offer or message<textarea rows="3" maxLength={1000} value={customerMessage} onChange={(event) => setCustomerMessage(event.target.value)} placeholder="Write your offer or a message for the owner…" required /></label>
              <p className="car-request-note">Include your proposed price in the message. The owner will reply in your account inbox.</p>
              <button className="car-details-whatsapp" type="submit" disabled={requesting || car.status !== "Available"}>{requesting ? "Sending…" : "Send purchase request"}</button>
              {purchaseMessage && <p role="status">{purchaseMessage}</p>}
            </form>

            <a className="car-details-whatsapp-link" href={`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer">
              WhatsApp about this car
            </a>
            <Link className="car-back-button car-back-bottom" to={browseDestination}>
              <ArrowLeft size={18} aria-hidden="true" /> Back to Browse Cars
            </Link>
          </div>
        </article>
      )}
    </main>
  );
}
