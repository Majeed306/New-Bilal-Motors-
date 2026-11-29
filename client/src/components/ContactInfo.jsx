import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL, BUSINESS } from "../config";
import { CarFront, MessageSquareQuote, UsersRound, CalendarDays } from "lucide-react";

const tagline =
  "A wide range of new and used cars is available according to your preferences and budget. Visit Bilal Motors today for vehicles in excellent condition, quality cars, and reasonable prices.";
const service =
  "We provide professional guidance and excellent service for buying and selling vehicles.";

const chiefPatrons = [
  { name: "Abdul Rasheed", phone: "03331765130" },
  { name: "Musa Khan", phone: "03017550486" },
];

const contacts = [
  { name: "Ajab Khan", phone: "03337891893" },
  { name: "Ashraf Khan", phone: "03333335380" },
  { name: "Waheed", phone: "+923186756427" },
];

const toWhatsApp = (p) =>
  "92" + p.replace(/^\+?92/, "").replace(/^0/, "").replace(/\D/g, "");

function PersonList({ title, people }) {
  return (
    <div className="contact-group">
      <h3>{title}</h3>
      {people.map((p) => (
        <div className="contact-row" key={p.phone}>
          <a href={`tel:${p.phone}`}>{p.phone}</a>
          <span> — {p.name}</span>
          <a
            className="wa-link"
            href={`https://wa.me/${toWhatsApp(p.phone)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
        </div>
      ))}
    </div>
  );
}

export default function ContactInfo() {
  const mapUrl = "https://maps.app.goo.gl/BNPwMGRHTUYYVYt5A";
  const [availableCars, setAvailableCars] = useState(null);

  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/cars`)
      .then(({ data }) => {
        if (active) setAvailableCars(data.filter((car) => car.status === "Available").length);
      })
      .catch(() => {
        if (active) setAvailableCars(-1);
      });
    return () => { active = false; };
  }, []);

  const businessStats = [
    { label: "Stock Available Cars", value: availableCars === null ? "…" : availableCars < 0 ? "—" : availableCars.toLocaleString("en-PK"), Icon: CarFront },
    { label: "Customers Reviews", value: "2200+", Icon: MessageSquareQuote },
    { label: "Happy Customers", value: "2500+", Icon: UsersRound },
    { label: "Years of Experience", value: "12", Icon: CalendarDays }
  ];

  return (
    <section className="contact-info" id="contact">
      <p className="contact-tagline">{tagline}</p>
      <p className="contact-service">{service}</p>
      <PersonList title="Chief Patrons:" people={chiefPatrons} />
      <PersonList title="Contact:" people={contacts} />
      <div className="contact-address">
        <p>📍 Address: {BUSINESS.address}</p>
        <a className="map-link" href={mapUrl} target="_blank" rel="noreferrer">
          View on Map
        </a>
      </div>

      <section className="why-choose" aria-labelledby="why-choose-title">
        <p className="why-choose-eyebrow">NEW BILAL MOTORS</p>
        <h2 id="why-choose-title">Why Choose New Bilal Motors?</h2>
        <div className="why-choose-layout">
          <p className="why-choose-copy">
            At New Bilal Motors, we are dedicated to providing a seamless car-buying experience with exceptional customer service. With a wide range of high-quality vehicles, we ensure reliability and affordability for every customer. Our transparent process, expert guidance, and commitment to excellence make your dream car easily accessible. With years of industry experience and a trusted reputation, New Bilal Motors is your go-to destination for finding the perfect vehicle. Your satisfaction is our priority, and we go the extra mile to meet your needs. Choose New Bilal Motors for quality, trust, and unmatched value!
          </p>
          <img className="why-choose-photo" src="/why-choose-fortuner.png" alt="Toyota Fortuner at Bilal Motors" loading="lazy" />
        </div>
        <div className="business-stats">
          {businessStats.map(({ label, value, Icon }) => (
            <article className="business-stat" key={label}>
              <span className="business-stat-icon"><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span>
              <strong>{value}</strong>
              <span>{label}</span>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
