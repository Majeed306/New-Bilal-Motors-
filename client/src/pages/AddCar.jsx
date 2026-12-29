import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL, resolveCarImageUrl } from "../config";

const EMPTY_FORM = {
  company: "",
  model: "",
  year: "",
  mileage: "",
  fuelType: "",
  engineCc: "",
  transmission: "",
  registration: "",
  purchasePrice: "",
  expenses: "",
  askingPrice: "",
  purchaseDate: "",
  imageUrl: "",
  bodyType: "",
  color: "",
  condition: "Used",
  status: "Available",
  description: "",
  featured: false
};
const MAX_IMAGES_PER_CAR = 8;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function PendingCarImage({ file, index, isCover, onDragStart, onDragOver, onDrop, onDragEnd, onRemove }) {
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div
      className={`pending-car-image${isCover ? " is-cover" : ""}`}
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(event) => { event.preventDefault(); onDragOver(index); }}
      onDrop={(event) => { event.preventDefault(); onDrop(index); }}
      onDragEnd={onDragEnd}
      aria-label={`${file.name}${isCover ? ", cover photo" : ", drag to reorder"}`}
    >
      {previewUrl && <img src={previewUrl} alt={`Selected ${file.name}`} />}
      <span className="pending-photo-badge">{isCover ? "Cover Photo" : "Drag to reorder"}</span>
      <div className="pending-photo-caption">
        <span title={file.name}>{file.name}</span>
        <button type="button" onClick={() => onRemove(file)}>Remove</button>
      </div>
    </div>
  );
}

// Used for BOTH "Add New Car" (/add-car) and "Edit Car" (/edit-car/:id)
function AddCar() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [activeCarId, setActiveCarId] = useState(id || "");
  const carId = id || activeCarId;
  const isEditing = Boolean(carId);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [draggedFileIndex, setDraggedFileIndex] = useState(null);

  const authHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });

  useEffect(() => {
    setActiveCarId(id || "");
  }, [id]);

  useEffect(() => {
    if (!isEditing) return;

    async function loadCar() {
      try {
        setLoading(true);
        const response = await axios.get(`${API_BASE_URL}/cars`, authHeaders());
        const car = response.data.find((item) => item._id === id);

        if (!car) {
          setError("Car not found");
          return;
        }

        setFormData({
          company: car.company || "",
          model: car.model || "",
          year: car.year || "",
          mileage: car.mileage ?? "",
          fuelType: car.fuelType || "",
          engineCc: car.engineCc ?? "",
          transmission: car.transmission || "",
          registration: car.registration || "",
          purchasePrice: car.purchasePrice ?? "",
          expenses: car.expenses ?? "",
          askingPrice: car.askingPrice ?? "",
          purchaseDate: car.purchaseDate ? car.purchaseDate.slice(0, 10) : "",
          imageUrl: car.imageUrl || "",
          bodyType: car.bodyType || "",
          color: car.color || "",
          condition: car.condition || "Used",
          status: car.status || "Available",
          description: car.description || "",
          featured: Boolean(car.featured)
        });
        const savedImages = (car.images || []).map((image) => ({
          ...image,
          legacy: false
        }));
        if (car.imageUrl && !savedImages.some((image) => image.url === car.imageUrl)) {
          savedImages.push({ url: car.imageUrl, publicId: "", legacy: true });
        }
        setImages(savedImages);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load this car");
      } finally {
        setLoading(false);
      }
    }

    loadCar();
  }, [id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleImageFiles = (e) => {
    const pickedFiles = Array.from(e.target.files || []);
    const validFiles = pickedFiles.filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase()) &&
        file.size <= MAX_IMAGE_SIZE
    );

    if (validFiles.length !== pickedFiles.length) {
      setError("Choose JPEG, PNG, or WebP images up to 5 MB each.");
    } else {
      setError("");
    }

    const slotsLeft = MAX_IMAGES_PER_CAR - images.length - imageFiles.length;
    if (validFiles.length > slotsLeft) {
      setError(`A car can have up to ${MAX_IMAGES_PER_CAR} photos.`);
    }
    setImageFiles((previous) => [
      ...previous,
      ...validFiles.slice(0, Math.max(0, slotsLeft))
    ]);
    e.target.value = "";
  };

  const reorderPendingPhotos = (targetIndex) => {
    if (draggedFileIndex === null || draggedFileIndex === targetIndex) return;
    setImageFiles((previous) => {
      const reordered = [...previous];
      const [moved] = reordered.splice(draggedFileIndex, 1);
      reordered.splice(targetIndex, 0, moved);
      return reordered;
    });
    setDraggedFileIndex(null);
  };

  const removeSavedImage = async (image) => {
    if (image.legacy) {
      setFormData((previous) => ({ ...previous, imageUrl: "" }));
      setImages((previous) => previous.filter((item) => item !== image));
      return;
    }

    if (!window.confirm("Remove this car photo?")) return;
    const imageId = /^[a-f\d]{24}$/i.test(image.publicId || "")
      ? image.publicId
      : image._id;
    try {
      await axios.delete(
        `${API_BASE_URL}/cars/${carId}/images/${imageId}`,
        authHeaders()
      );
      setImages((previous) => previous.filter((item) => item !== image));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to remove this photo");
    }
  };

  const moveSavedImage = async (index, direction) => {
    const next = [...images]; const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    try {
      await axios.put(`${API_BASE_URL}/cars/${carId}/images/order`, { imageIds: next.map((image) => image._id) }, authHeaders());
      setImages(next);
    } catch (err) { setError(err.response?.data?.message || "Unable to reorder photos"); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    const payload = {
      ...formData,
      year: Number(formData.year),
      mileage: formData.mileage === "" ? null : Number(formData.mileage),
      fuelType: formData.fuelType,
      engineCc: formData.engineCc === "" ? null : Number(formData.engineCc),
      transmission: formData.transmission,
      purchasePrice: Number(formData.purchasePrice),
      expenses: Number(formData.expenses || 0),
      askingPrice: Number(formData.askingPrice)
    };

    let savedCarId = carId;
    const wasNewCar = !savedCarId;
    try {
      if (isEditing) {
        await axios.put(`${API_BASE_URL}/cars/${savedCarId}`, payload, authHeaders());
      } else {
        const response = await axios.post(`${API_BASE_URL}/cars`, payload, authHeaders());
        savedCarId = response.data._id;
        setActiveCarId(savedCarId);
      }

      for (const file of [...imageFiles]) {
        const response = await axios.post(
          `${API_BASE_URL}/cars/${savedCarId}/images`,
          file,
          {
            headers: {
              ...authHeaders().headers,
              "Content-Type": file.type
            },
            transformRequest: [(data) => data]
          }
        );
        setImages((previous) => [...previous, response.data.image]);
        setImageFiles((previous) => previous.filter((item) => item !== file));
      }

      navigate("/inventory");
    } catch (err) {
      console.error("Save car error:", err);
      const message = err.response?.data?.message || "Unable to save car";
      setError(
        savedCarId && wasNewCar
          ? `Car details were saved, but a photo upload failed. Retry the remaining photo uploads below. ${message}`
          : message
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="auth-container"><p>Loading car...</p></div>;
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="auth-container">
      <form className="auth-box add-car-form" onSubmit={handleSubmit}>
        <h1 className="add-car-brand">
          <span>NEW BILAL</span> <strong>MOTORS</strong>
        </h1>
        <h2>{isEditing ? "Edit Car" : "Add New Car"}</h2>

        {error && <p className="form-error">{error}</p>}

        <div className="add-car-form-grid">
          <div className="add-car-field">
            <label htmlFor="car-company">Company</label>
            <input id="car-company" name="company" placeholder="e.g. Toyota" value={formData.company} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-model">Model</label>
            <input id="car-model" name="model" placeholder="e.g. Corolla" value={formData.model} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-year">Model Year</label>
            <input id="car-year" name="year" type="number" min="1950" max={currentYear + 1} placeholder="e.g. 2023" value={formData.year} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-mileage">Mileage (KM driven)</label>
            <input id="car-mileage" name="mileage" type="number" min="0" placeholder="e.g. 47,000 KM" value={formData.mileage} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-fuel">Fuel Type</label>
            <select id="car-fuel" name="fuelType" value={formData.fuelType} onChange={handleChange} required>
              <option value="">Select fuel type</option>
              <option>Petrol</option><option>Diesel</option><option>Hybrid</option><option>Electric</option><option>CNG</option><option>LPG</option>
            </select>
          </div>
          <div className="add-car-field">
            <label htmlFor="car-engine-cc">Engine Capacity (CC)</label>
            <input id="car-engine-cc" name="engineCc" type="number" min="1" step="1" placeholder="e.g. 1500 cc" value={formData.engineCc} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-transmission">Transmission</label>
            <select id="car-transmission" name="transmission" value={formData.transmission} onChange={handleChange} required>
              <option value="">Select transmission</option>
              <option>Automatic</option><option>Manual</option>
            </select>
          </div>
          <div className="add-car-field">
            <label htmlFor="car-registration">Registration Number</label>
            <input id="car-registration" name="registration" placeholder="Registration Number" value={formData.registration} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-body-type">Body type</label>
            <select id="car-body-type" name="bodyType" value={formData.bodyType} onChange={handleChange}><option value="">Select body type</option>{["Sedan", "Hatchback", "SUV", "Crossover", "Coupe", "Van", "Pickup", "Wagon"].map((type) => <option key={type}>{type}</option>)}</select>
          </div>
          <div className="add-car-field"><label htmlFor="car-color">Color</label><input id="car-color" name="color" value={formData.color} onChange={handleChange} placeholder="e.g. White" /></div>
          <div className="add-car-field"><label htmlFor="car-condition">Condition</label><select id="car-condition" name="condition" value={formData.condition} onChange={handleChange}><option>New</option><option>Used</option><option>Certified</option></select></div>
          <div className="add-car-field"><label htmlFor="car-status">Availability</label><select id="car-status" name="status" value={formData.status} onChange={handleChange}><option>Available</option><option>Reserved</option></select></div>
          <div className="add-car-field">
            <label htmlFor="car-purchase-price">Purchase Price (PKR)</label>
            <input id="car-purchase-price" name="purchasePrice" type="number" min="0" placeholder="Purchase Price" value={formData.purchasePrice} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-expenses">Expenses (PKR)</label>
            <input id="car-expenses" name="expenses" type="number" min="0" placeholder="Expenses" value={formData.expenses} onChange={handleChange} />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-asking-price">Asking Price (PKR)</label>
            <input id="car-asking-price" name="askingPrice" type="number" min="0" placeholder="Asking Price" value={formData.askingPrice} onChange={handleChange} required />
          </div>
          <div className="add-car-field">
            <label htmlFor="car-purchase-date">Purchase Date</label>
            <input id="car-purchase-date" name="purchaseDate" type="date" value={formData.purchaseDate} onChange={handleChange} required />
          </div>
        </div>
        <div className="add-car-field"><label htmlFor="car-description">Description</label><textarea id="car-description" name="description" rows="4" maxLength="3000" value={formData.description} onChange={handleChange} placeholder="Vehicle details, features and condition" /></div>
        <label className="car-featured-toggle"><input type="checkbox" name="featured" checked={formData.featured} onChange={(event) => setFormData((previous) => ({ ...previous, featured: event.target.checked }))} /> Feature this car in the catalogue</label>

        <div className="add-car-photo-field">
        <label className="add-car-field-label" htmlFor="car-image-files">
          Car photos (up to {MAX_IMAGES_PER_CAR}, 5 MB each)
        </label>
        <input
          id="car-image-files"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={saving}
          onChange={handleImageFiles}
        />
        {images.length > 0 && (
          <div className="car-image-previews">
            {images.map((image, index) => (
              <div className="car-image-preview" key={image.publicId || image.url}>
                <img src={resolveCarImageUrl(image.url)} alt={`Saved car photo ${index + 1}`} />
                {index === 0 && <span className="photo-cover-badge">Current Cover</span>}
                <button type="button" disabled={index === 0} onClick={() => moveSavedImage(index, -1)} aria-label="Move photo earlier">↑</button>
                <button type="button" disabled={index === images.length - 1} onClick={() => moveSavedImage(index, 1)} aria-label="Move photo later">↓</button>
                <button type="button" onClick={() => removeSavedImage(image)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
        {imageFiles.length > 0 && (
          <div>
          <p className="photo-upload-note">{imageFiles.length} photo{imageFiles.length === 1 ? "" : "s"} ready. Save the car to upload them.</p>
          <div className="pending-car-images-grid">
            {imageFiles.map((file, index) => (
              <PendingCarImage
                key={`${file.name}-${file.lastModified}-${index}`}
                file={file}
                index={index}
                isCover={index === 0 && images.length === 0}
                onDragStart={setDraggedFileIndex}
                onDragOver={() => {}}
                onDrop={reorderPendingPhotos}
                onDragEnd={() => setDraggedFileIndex(null)}
                onRemove={(removedFile) => setImageFiles((previous) => previous.filter((item) => item !== removedFile))}
              />
            ))}
          </div>
          </div>
        )}
        </div>

        <button type="submit" disabled={saving}>
          {saving ? (imageFiles.length ? "Saving & uploading photos..." : "Saving...") : isEditing ? "Save Changes" : imageFiles.length ? "Save Car & Upload Photos" : "Save Car"}
        </button>

        <button className="form-secondary-button" type="button" onClick={() => navigate("/inventory")}>
          Back to Inventory
        </button>
      </form>
    </div>
  );
}

export default AddCar;
