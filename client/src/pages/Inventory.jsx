import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, resolveCarImageUrl } from "../config";

const API = `${API_BASE_URL}/cars`;

const money = (amount) => Number(amount || 0).toLocaleString("en-PK");

// OWNER-ONLY stock management: costs, profit, edit and delete.
function Inventory() {
  const [searchParams] = useSearchParams();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(() => ["Available", "Reserved", "Sold"].includes(searchParams.get("status")) ? searchParams.get("status") : "All");
  useEffect(() => { const status = searchParams.get("status"); setStatusFilter(["Available", "Reserved", "Sold"].includes(status) ? status : "All"); }, [searchParams]);
  const [sellingCar, setSellingCar] = useState(null);
  const [saleForm, setSaleForm] = useState({ name: "", fatherName: "", phone: "", address: "", salePrice: "", downPayment: "" });
  const [installmentCount, setInstallmentCount] = useState("1");
  const [firstDueDate, setFirstDueDate] = useState(() => { const date = new Date(); date.setMonth(date.getMonth() + 1); return date.toISOString().slice(0, 10); });
  const [savingSale, setSavingSale] = useState(false);
  const [notice, setNotice] = useState("");
  const [existingCustomers, setExistingCustomers] = useState([]);
  const [saleCustomerType, setSaleCustomerType] = useState("walkin");
  const [saleCustomerId, setSaleCustomerId] = useState("");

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
      setNotice(err.response?.data?.message || "Unable to delete car.");
    }
  }

  async function openSaleForm(car) {
    setNotice("");
    setSellingCar(car);
    setSaleForm({ name: "", fatherName: "", phone: "", address: "", salePrice: String(car.askingPrice || ""), downPayment: String(car.askingPrice || "") });
    setInstallmentCount(Number(car.askingPrice || 0) > 0 ? "0" : "1");
    setSaleCustomerType("walkin");
    setSaleCustomerId("");
    try {
      const response = await axios.get(`${API_BASE_URL}/dashboard/customers`, authHeaders());
      setExistingCustomers(response.data.filter((customer) => customer.role === "customer"));
    } catch { setExistingCustomers([]); }
  }

  async function sellCar(event) {
    event.preventDefault();
    if (!sellingCar) return;
    const salePrice = Number(saleForm.salePrice);
    const downPayment = Number(saleForm.downPayment);
    if (!Number.isFinite(salePrice) || salePrice <= 0 || !Number.isFinite(downPayment) || downPayment < 0 || downPayment > salePrice) {
      setNotice("Enter a valid sale price and a down payment between zero and the sale price.");
      return;
    }
    setSavingSale(true);
    const balance = salePrice - downPayment;
    const count = Number(installmentCount);
    if (balance > 0 && (!Number.isInteger(count) || count < 1 || !firstDueDate)) {
      setSavingSale(false);
      setNotice("Add a valid installment count and first due date for the remaining balance.");
      return;
    }
    const baseAmount = Math.round((balance / count) * 100) / 100;
    const schedule = balance > 0 ? Array.from({ length: count }, (_, index) => ({
      amount: index === count - 1 ? Number((balance - baseAmount * (count - 1)).toFixed(2)) : baseAmount,
      dueDate: (() => { const due = new Date(`${firstDueDate}T12:00:00`); due.setMonth(due.getMonth() + index); return due.toISOString().slice(0, 10); })()
    })) : [];
    try {
      const saleData = {
        car: sellingCar._id,
        salePrice,
        downPayment,
        installmentSchedule: schedule
      };
      if (saleCustomerType === "existing") saleData.customer = saleCustomerId;
      else saleData.walkInCustomer = { name: saleForm.name, fatherName: saleForm.fatherName, phone: saleForm.phone, address: saleForm.address };
      await axios.post(`${API_BASE_URL}/sales`, saleData, authHeaders());
      setCars((previous) => previous.map((item) => item._id === sellingCar._id ? { ...item, status: "Sold", soldPrice: salePrice, soldAt: new Date().toISOString() } : item));
      setSellingCar(null);
      setNotice("Sale recorded successfully.");
    } catch (err) {
      setNotice(err.response?.data?.message || "Unable to record this sale.");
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
      {notice && <p className="sales-inline-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></p>}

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
          <option value="Reserved">Reserved</option>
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
              <div className="car-card inventory-car-card" key={car._id}>
                {(() => {
                  const images = [
                    ...(car.images || []).map((image) => image.url),
                    car.imageUrl
                  ].filter((url, index, urls) => url && urls.indexOf(url) === index);
                  return images.length > 0 ? (
                    <div className="car-image-gallery inventory-car-gallery">
                      {images.slice(0, 3).map((url, index) => (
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
            <label>Customer type<select value={saleCustomerType} onChange={(e) => setSaleCustomerType(e.target.value)}><option value="walkin">New walk-in customer</option><option value="existing">Existing customer</option></select></label>
            {saleCustomerType === "existing" ? <label>Customer<select required value={saleCustomerId} onChange={(e) => setSaleCustomerId(e.target.value)}><option value="">Select customer</option>{existingCustomers.map((customer) => <option key={customer._id} value={customer._id}>{customer.name} · {customer.phone}</option>)}</select></label> :
            <div className="sale-modal-fields">
              <label>Customer name<input required value={saleForm.name} onChange={(e) => setSaleForm({ ...saleForm, name: e.target.value })} /></label>
              <label>Father’s name<input value={saleForm.fatherName} onChange={(e) => setSaleForm({ ...saleForm, fatherName: e.target.value })} /></label>
              <label>Mobile number<input required type="tel" value={saleForm.phone} onChange={(e) => setSaleForm({ ...saleForm, phone: e.target.value })} /></label>
              <label>Address<input value={saleForm.address} onChange={(e) => setSaleForm({ ...saleForm, address: e.target.value })} /></label>
            </div>}
            <label>Sale price (Rs.)<input required type="number" min="1" value={saleForm.salePrice} onChange={(e) => setSaleForm({ ...saleForm, salePrice: e.target.value })} /></label>
            <div className="sale-modal-fields">
              <label>Down payment (Rs.)<input required type="number" min="0" max={saleForm.salePrice} value={saleForm.downPayment} onChange={(e) => setSaleForm({ ...saleForm, downPayment: e.target.value })} /></label>
              <label>Number of installments<select value={installmentCount} onChange={(e) => { const value = e.target.value; setInstallmentCount(value); setSaleForm((current) => ({ ...current, downPayment: value === "0" ? current.salePrice : (Number(current.downPayment) >= Number(current.salePrice) ? "0" : current.downPayment) })); }}><option value="0">0 · Full cash</option>{Array.from({ length: 60 }, (_, index) => <option key={index + 1} value={String(index + 1)}>{index + 1} installment{index ? "s" : ""}</option>)}</select></label>
              {Number(installmentCount) > 0 && <label>First installment due date<input required type="date" value={firstDueDate} onChange={(e) => setFirstDueDate(e.target.value)} /></label>}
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
