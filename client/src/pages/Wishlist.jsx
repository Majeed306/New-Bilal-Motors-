import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../config";
import { getCarPhotoUrls } from "../utils/carPhotos";

export default function Wishlist() {
  const [cars, setCars] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    axios.get(`${API_BASE_URL}/wishlist`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(({ data }) => setCars(Array.isArray(data) ? data : []))
      .catch((err) => setError(err.response?.data?.message || "Unable to load your wishlist."))
      .finally(() => setLoading(false));
  }, []);
  const remove = async (car) => {
    try {
      await axios.delete(`${API_BASE_URL}/wishlist/${car._id}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      setCars((rows) => rows.filter((row) => row._id !== car._id));
      setMessage("Car removed from your wishlist.");
    } catch (err) { setError(err.response?.data?.message || "Unable to update your wishlist."); }
  };
  return <main className="wishlist-page"><header><span className="bm-public-eyebrow">YOUR SAVED CARS</span><h1>My Wishlist</h1><p>Cars you want to come back to.</p><span className="wishlist-count">{cars.length} saved {cars.length === 1 ? "car" : "cars"}</span></header>{message && <p role="status" className="my-account-success">{message}</p>}{error && <p role="alert" className="my-account-alert">{error}</p>}{loading ? <p>Loading your wishlist…</p> : cars.length ? <div className="wishlist-grid">{cars.map((car) => { const photo = getCarPhotoUrls(car)[0]; return <article key={car._id}><Link className="wishlist-car-link" to={`/cars/${car._id}`}><div className="wishlist-photo">{photo ? <img src={photo} alt={`${car.company} ${car.model}`} /> : <span>Photo coming soon</span>}</div><div className="wishlist-card-copy"><h2>{car.company} {car.model} · {car.year}</h2><p>Rs. {Number(car.askingPrice || 0).toLocaleString("en-PK")}</p></div></Link><div className="wishlist-card-actions"><Link className="bm-public-button" to={`/cars/${car._id}`}>View car</Link><button type="button" onClick={() => remove(car)}>♥ Remove</button></div></article>; })}</div> : <div className="my-account-empty">Your wishlist is empty. <Link to="/#cars">Browse available cars</Link></div>}</main>;
}
