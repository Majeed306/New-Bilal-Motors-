import { useEffect, useState } from "react";
import { API_BASE_URL, BUSINESS } from "../config";

function Stars({ rating }) {
  return <span className="bm-review-stars" aria-label={`${rating} out of 5 stars`}>{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>;
}

export default function ClientReviews() {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [reviewProfile, setReviewProfile] = useState({ authenticated: false, name: "", canSubmit: true, review: null });
  const [profileLoading, setProfileLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const displayedReviews = reviews.slice(0, 3);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/reviews/public`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Reviews are unavailable.");
        if (active) setReviews(data);
      })
      .catch(() => { if (active) setError("Client reviews could not load right now."); });
    const token = localStorage.getItem("token");
    fetch(`${API_BASE_URL}/reviews/mine`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (response) => { const data = await response.json(); if (response.ok && active) setReviewProfile(data); })
      .catch(() => {})
      .finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, []);

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewProfile.canSubmit || submitting) return;
    setStatus("");
    setError("");
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ rating: Number(rating), comment })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Review submission failed.");
      setStatus(data.message || "Review submitted successfully.");
      setReviewProfile((profile) => ({ ...profile, canSubmit: false, review: data.review || { status: "pending" } }));
      setComment("");
      setRating("5");
    } catch (submitError) {
      setError(submitError.message || "Unable to send your review.");
    } finally { setSubmitting(false); }
  };

  return (
    <section className="bm-client-reviews" aria-labelledby="bm-reviews-title">
      <div className="bm-client-reviews-inner">
        <div className="bm-reviews-heading">
          <div><span className="bm-public-eyebrow">HAPPY CLIENTS</span><h2 id="bm-reviews-title">Good words from our clients</h2></div>
          <p>Have you bought a car from us? Share your experience with future customers.</p>
        </div>
        <a className="bm-google-rating" href={BUSINESS.mapUrl} target="_blank" rel="noreferrer"><strong>Read reviews on Google Maps</strong><small>Opens the dealership listing ↗</small></a>

        {displayedReviews.length ? (
          <div className="bm-review-list">
            {displayedReviews.map((review) => (
              <article className="bm-review-card" key={review._id}>
                <Stars rating={review.rating} />
                <blockquote>“{review.comment}”</blockquote>
                <div className="bm-review-author"><span className="bm-review-avatar" aria-hidden="true">{(review.name || "C").trim().charAt(0).toUpperCase()}</span><span>{review.name || "Customer"}<small>{review.source || "New Bilal Motors customer"}</small></span></div>
              </article>
            ))}
          </div>
        ) : !error ? <p className="bm-reviews-empty">Be the first client to share a review of New Bilal Motors.</p> : null}

        <form className="bm-review-form" onSubmit={submitReview}>
          <h3>Leave a review</h3>
          <p>{reviewProfile.authenticated ? `Your review will use your account name: ${reviewProfile.name || "Customer"}.` : "Your name is optional and will remain blank when you review without an account."} Reviews are checked before they appear here.</p>
          {profileLoading ? <p className="bm-review-status" role="status">Checking your review eligibility…</p> : reviewProfile.canSubmit ? <>
            <label>Your rating<select value={rating} onChange={(event) => setRating(event.target.value)}><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Good</option><option value="3">★★★☆☆ — Okay</option><option value="2">★★☆☆☆ — Poor</option><option value="1">★☆☆☆☆ — Very poor</option></select></label>
            <label>Your experience<textarea value={comment} onChange={(event) => setComment(event.target.value)} minLength={10} maxLength={1200} rows={4} placeholder="Tell us about your experience" required /></label>
          </> : <p className="bm-review-status" role="status">{status || `You have already submitted a review${reviewProfile.review?.status ? ` (${reviewProfile.review.status})` : ""}. Only one review is allowed per account.`}</p>}
          {error && <p className="bm-review-status" role="alert">{error}</p>}
          {!profileLoading && reviewProfile.canSubmit && <button type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit review"}</button>}
        </form>
      </div>
    </section>
  );
}
