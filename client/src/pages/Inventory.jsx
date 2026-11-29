import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, resolveCarImageUrl } from "../config";

const API = `${API_BASE_URL}/cars`;

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");

// OWNER-ONLY stock management: costs, profit, edit and delete.
function Inventory() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sellingCar, setSellingCar] = useState(null);
  const [saleForm, setSaleForm] = useState({ name: "", fatherName: "", phone: "", address: "", salePrice: "", downPayment: "" });
  const [installmentCount, setInstallmentCount] = useState("1");
  const [firstDueDate, setFirstDueDate] = useState(() => { const date = new Date(); date.setMonth(date.getMonth() + 1); return date.toISOString().slice(0, 10); });
  const [savingSale, setSavingSale] = useState(false);

  const authHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });

  useEffect(() => {
    async function fetchCars() {
      try {
        // The token makes the server include Sold cars and cost prices
        const response = await axios.get(API, authHeaders());
        setCars(response.data);
        setError("");
      } catch (err) {
        console.error("FETCH CARS ERROR:", err);
        setError(
          err.response?.data?.message ||
            "Unable to load cars. Check that the server is running."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchCars();
  }, []);

  async function deleteCar(car) {
    if (!window.confirm(`Delete ${car.company} ${car.model}?`)) return;

    try {
      await axios.delete(`${API}/${car._id}`, authHeaders());
      setCars((previous) => previous.filter((item) => item._id !== car._id));
    } catch (err) {
      console.error("DELETE CAR ERROR:", err);
      alert(err.response?.data?.message || "Unable to delete car.");
    }
  }

  function openSaleForm(car) {
    setSellingCar(car);
    setSaleForm({ name: "", fatherName: "", phone: "", address: "", salePrice: String(car.askingPrice || ""), downPayment: String(car.askingPrice || "") });
    setInstallmentCount("1");
  }

  async function sellCar(event) {
    event.preventDefault();
    if (!sellingCar) return;
    const salePrice = Number(saleForm.salePrice);
    // Inventory's Sell action records a completed cash sale.
    const downPayment = salePrice;
    if (!Number.isFinite(salePrice) || salePrice <= 0 || !Number.isFinite(downPayment) || downPayment < 0 || downPayment > salePrice) {
      window.alert("Enter a valid sale price and a down payment between zero and the sale price.");
      return;
    }
    setSavingSale(true);
    const balance = salePrice - downPayment;
    const count = Number(installmentCount);
    if (balance > 0 && (!Number.isInteger(count) || count < 1 || !firstDueDate)) {
      setSavingSale(false);
      window.alert("Add a valid installment count and first due date for the remaining balance.");
      return;
    }
    const schedule = balance > 0 ? Array.from({ length: count }, (_, index) => ({
      amount: index === count - 1 ? Number((balance - Math.floor(balance / count) * (count - 1)).toFixed(2)) : Math.floor(balance / count),
      dueDate: (() => { const due = new Date(`${firstDueDate}T12:00:00`); due.setMonth(due.getMonth() + index); return due.toISOString().slice(0, 10); })()
    })) : [];
    try {
      await axios.post(`${API_BASE_URL}/sales`, {
        car: sellingCar._id,
        salePrice,
        downPayment,
        walkInCustomer: { name: saleForm.name, fatherName: saleForm.fatherName, phone: saleForm.phone, address: saleForm.address },
        installmentSchedule: schedule
      }, authHeaders());
      setCars((previous) => previous.map((item) => item._id === sellingCar._id ? { ...item, status: "Sold", soldPrice: salePrice, soldAt: new Date().toISOString() } : item));
      setSellingCar(null);
    } catch (err) {
      window.alert(err.response?.data?.message || "Unable to record this sale.");
    } finally {
      setSavingSale(false);
    }
  }

  const availableCount = cars.filter((car) => car.status === "Available").length;
  const soldCount = cars.filter((car) => car.status === "Sold").length;

  const visibleCars = useMemo(() => {
    const term = search.trim().toLowerCase();

    return cars.filter((car) => {
      if (statusFilter !== "All" && car.status !== statusFilter) return false;

      if (!term) return true;

      return `${car.company} ${car.model} ${car.year} ${car.registration || ""} ${car.mileage ?? ""} ${car.fuelType || ""} ${car.engineCc ?? ""} ${car.transmission || ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [cars, search, statusFilter]);

  return (
    <div className="inventory">
      <h1>Car Inventory</h1>
      <p>Manage New Bilal Motors vehicles (visible to the owner only)</p>

      <div className="inventory-stats">
        <div className="stat">
          <h2>{cars.length}</h2>
          <p>Total Cars</p>
        </div>

        <div className="stat">
          <h2>{availableCount}</h2>
          <p>Available Cars</p>
        </div>

        <div className="stat">
          <h2>{soldCount}</h2>
          <p>Sold Cars</p>
        </div>
      </div>

      <div className="form-box inventory-toolbar">
        <input
          type="search"
          placeholder="Search company, model, year or registration"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All cars</option>
          <option value="Available">Available only</option>
          <option value="Sold">Sold only</option>
        </select>

        <Link to="/add-car" className="gold-btn">
          + Add New Car
        </Link>
      </div>

      <div className="car-list">
        <h2>Saved Vehicles ({visibleCars.length})</h2>

        {loading && <p>Loading cars...</p>}
        {error && <p className="dashboard-error">{error}</p>}

        {!loading && !error && visibleCars.length === 0 && (
          <p>No cars found.</p>
        )}

        <div className="catalog-grid">
          {visibleCars.map((car) => {
            const totalCost =
              Number(car.purchasePrice || 0) + Number(car.expenses || 0);
            const expectedProfit = Number(car.askingPrice || 0) - totalCost;

            return (
              <div className="car-card" key={car._id}>
                {(() => {
                  const images = [
                    ...(car.images || []).map((image) => image.url),
                    car.imageUrl
                  ].filter((url, index, urls) => url && urls.indexOf(url) === index);
                  return images.length > 0 ? (
                    <div className="car-image-gallery">
                      {images.map((url, index) => (
                        <img
                          key={url}
                          src={resolveCarImageUrl(url)}
                          alt={`${car.company} ${car.model} photo ${index + 1}`}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ))}
                    </div>
                  ) : null;
                })()}

                <h3>
                  {car.company} {car.model}
                </h3>

                <p>Year: {car.year}</p>
                {car.mileage != null && <p>Mileage: {Number(car.mileage).toLocaleString("en-PK")} KM</p>}
                {car.fuelType && <p>Fuel: {car.fuelType}</p>}
                {car.engineCc != null && <p>Engine: {Number(car.engineCc).toLocaleString("en-PK")} cc</p>}
                {car.transmission && <p>Transmission: {car.transmission}</p>}
                <p>Registration: {car.registration || "Not entered"}</p>
                <p>Purchase Price: Rs. {money(car.purchasePrice)}</p>
                <p>Expenses: Rs. {money(car.expenses)}</p>
                <p>Total Cost: Rs. {money(totalCost)}</p>
                <p>Asking Price: Rs. {money(car.askingPrice)}</p>
                {car.soldPrice != null && <p>Selling Price: Rs. {money(car.soldPrice)}</p>}
                <p>
                  {car.soldPrice != null ? "Realized Profit / Loss:" : "Expected Profit:"}{" "}
                  <strong className={(car.soldPrice != null ? Number(car.soldPrice) - totalCost : expectedProfit) < 0 ? "loss-text" : "profit-text"}>
                    Rs. {money(car.soldPrice != null ? Number(car.soldPrice) - totalCost : expectedProfit)}
                  </strong>
                </p>
                <p>
                  Purchase Date:{" "}
                  {car.purchaseDate
                    ? new Date(car.purchaseDate).toLocaleDateString("en-PK")
                    : "Not entered"}
                </p>
                <p>Status: {car.status}</p>

                <div className="card-actions">
                  {car.status === "Available" && (
                    <button className="sell-car-button" type="button" onClick={() => openSaleForm(car)}>
                      Sell
                    </button>
                  )}
                  <Link to={`/edit-car/${car._id}`} className="gold-btn">
                    Edit
                  </Link>

                  <button type="button" onClick={() => deleteCar(car)}>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {sellingCar && (
        <div className="sale-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSellingCar(null); }}>
          <form className="sale-modal" onSubmit={sellCar}>
            <button className="sale-modal-close" type="button" onClick={() => setSellingCar(null)} aria-label="Close">×</button>
            <h2>Record Vehicle Sale</h2>
            <p className="sale-modal-car">{sellingCar.company} {sellingCar.model} · {sellingCar.year}</p>
            <div className="sale-modal-car-details">
              <span>Registration <strong>{sellingCar.registration || "Not entered"}</strong></span>
              <span>Purchase price <strong>Rs. {money(sellingCar.purchasePrice)}</strong></span>
              <span>Expenses <strong>Rs. {money(sellingCar.expenses)}</strong></span>
            </div>
            <div className="sale-modal-fields">
              <label>Customer name<input required value={saleForm.name} onChange={(e) => setSaleForm({ ...saleForm, name: e.target.value })} /></label>
              <label>Father’s name<input value={saleForm.fatherName} onChange={(e) => setSaleForm({ ...saleForm, fatherName: e.target.value })} /></label>
              <label>Mobile number<input required type="tel" value={saleForm.phone} onChange={(e) => setSaleForm({ ...saleForm, phone: e.target.value })} /></label>
              <label>Address<input value={saleForm.address} onChange={(e) => setSaleForm({ ...saleForm, address: e.target.value })} /></label>
              <label>Sale price (Rs.)<input required type="number" min="1" value={saleForm.salePrice} onChange={(e) => setSaleForm({ ...saleForm, salePrice: e.target.value })} /></label>
            </div>
            <p className="sale-modal-balance">Profit / loss: <strong className={Number(saleForm.salePrice || 0) - Number(sellingCar.purchasePrice || 0) - Number(sellingCar.expenses || 0) < 0 ? "loss-text" : "profit-text"}>Rs. {money(Number(saleForm.salePrice || 0) - Number(sellingCar.purchasePrice || 0) - Number(sellingCar.expenses || 0))}</strong></p>
            <div className="card-actions"><button className="sell-car-button" type="submit" disabled={savingSale}>{savingSale ? "Saving sale…" : "Save Sale"}</button><button type="button" onClick={() => setSellingCar(null)}>Cancel</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

export default Inventory;
