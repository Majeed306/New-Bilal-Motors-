import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../config";

export default function ReviewManagement() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");
  const token = localStorage.getItem("token");

  const loadReviews = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/reviews`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load reviews.");
      setReviews(data);
    } catch (loadError) {
      setError(loadError.message || "Unable to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadReviews(); }, [loadReviews]);

  const updateStatus = async (id, status) => {
    setSavingId(id);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update review.");
      setReviews((current) => current.map((review) => review._id === id ? data : review));
    } catch (updateError) {
      setError(updateError.message || "Unable to update review.");
    } finally {
      setSavingId("");
    }
  };

  const pendingCount = reviews.filter((review) => review.status === "pending").length;
  return (
    <main className="bm-review-management">
      <span className="bm-public-eyebrow">OWNER OFFICE</span>
      <h1>Client Reviews</h1>
      <p>Review new submissions before publishing them. Approved reviews with four or five stars show on the public website.</p>
      <p><strong>{pendingCount}</strong> pending {pendingCount === 1 ? "review" : "reviews"}</p>
      {error && <p className="my-account-alert" role="alert">{error}</p>}
      {loading ? <p>Loading reviews…</p> : reviews.length === 0 ? <p className="my-account-empty">No client reviews have been submitted yet.</p> : reviews.map((review) => (
        <article className="bm-review-admin-card" key={review._id}>
          <header><div><strong>{review.name || "Guest customer"}</strong> · {review.rating} / 5 stars</div><span>{review.status} · {new Date(review.createdAt).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi" })}</span></header>
          <blockquote>{review.comment}</blockquote>
          <div className="bm-review-admin-actions">
            <button type="button" data-action="approved" disabled={savingId === review._id || review.status === "approved"} onClick={() => updateStatus(review._id, "approved")}>Approve</button>
            <button type="button" data-action="rejected" disabled={savingId === review._id || review.status === "rejected"} onClick={() => updateStatus(review._id, "rejected")}>Reject</button>
            {review.status !== "pending" && <button type="button" disabled={savingId === review._id} onClick={() => updateStatus(review._id, "pending")}>Return to pending</button>}
          </div>
        </article>
      ))}
    </main>
  );
}
