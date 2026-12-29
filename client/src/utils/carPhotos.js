import { resolveCarImageUrl } from "../config";

const isBrandAsset = (value) => {
  try {
    const path = new URL(value, window.location.origin).pathname.toLowerCase();
    return /(?:^|\/)(?:logo(?:-transparent|-mark)?|hero-banner|why-choose-fortuner)\.(?:png|jpe?g|webp|svg)$/.test(path);
  } catch {
    return false;
  }
};

export function getCarPhotoUrls(car) {
  if (!car) return [];
  const uploaded = (Array.isArray(car.images) ? car.images : [])
    .map((image) => typeof image === "string" ? image : image?.url)
    .filter(Boolean);
  const candidates = [...uploaded, car.imageUrl].filter(Boolean);
  return [...new Set(candidates.filter((url) => !isBrandAsset(url)))].map(resolveCarImageUrl);
}

// The current dealership logo was mistakenly saved as a vehicle photo in
// older inventory records. Its source dimensions identify that asset exactly.
export function isDealershipLogoImage(image) {
  return image?.naturalWidth >= 1409 && image?.naturalWidth <= 1413
    && image?.naturalHeight >= 1112 && image?.naturalHeight <= 1117;
}
