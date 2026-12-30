const SITE_URL = "https://new-bilal-motors.vercel.app";
const DEFAULT_IMAGE = `${SITE_URL}/logo.png`;

function setMeta(keyType, key, content) {
  let element = document.head.querySelector(`meta[${keyType}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(keyType, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

export function setPageMetadata({ title, description, path, image = DEFAULT_IMAGE, robots = "index,follow", ogType = "website", structuredData }) {
  const canonicalUrl = new URL(path, SITE_URL).toString();

  document.title = title;
  setMeta("name", "description", description);
  setMeta("name", "robots", robots);
  setMeta("property", "og:type", ogType);
  setMeta("property", "og:site_name", "New Bilal Motors");
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", canonicalUrl);
  setMeta("property", "og:image", image);
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", image);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  const schemaId = "page-structured-data";
  let schema = document.getElementById(schemaId);
  if (structuredData) {
    if (!schema) {
      schema = document.createElement("script");
      schema.id = schemaId;
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify(structuredData);
  } else {
    schema?.remove();
  }
}
