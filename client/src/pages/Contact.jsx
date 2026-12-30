import { useEffect, useState } from "react";
import { API_BASE_URL, BUSINESS } from "../config";
import { setPageMetadata } from "../utils/seo";
const contacts = [
  { name: "Abdul Rasheed", phone: "03331765130" },
  { name: "Musa Khan", phone: "03017550486" },
  { name: "Ajab Khan", phone: "03337891893" },
  { name: "Ashraf Khan", phone: "03333335380" },
  { name: "Waheed", phone: "+923186756427" }
];

export default function Contact() {
  useEffect(() => {
    setPageMetadata({
      title: "Contact New Bilal Motors | Dera Ghazi Khan",
      description: "Call, WhatsApp, or visit New Bilal Motors on Jampur Road near Dasti Pump, Dera Ghazi Khan. Get help with car listings and showroom visits.",
      path: "/contact"
    });
  }, []);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const mapUrl = BUSINESS.mapUrl;

  const sendMessage = async (event) => {
    event.preventDefault();
    setSending(true); setNotice("");
    const text = "Assalam o Alaikum, I am " + name + ". My phone number is " + phone + ". " + message;
    try {
      const response = await fetch(`${API_BASE_URL}/enquiries`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, message }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save enquiry.");
      setNotice("Your enquiry was saved. WhatsApp is opening so you can contact the showroom directly.");
      window.open(`https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    } catch (error) { setNotice(error.message || "Unable to submit enquiry."); }
    finally { setSending(false); }
  };

  return (
    <main className="bm-contact-page">
      <section className="bm-contact-hero">
        <span className="bm-public-eyebrow">WE'RE HERE TO HELP</span>
        <h1>Let's talk <em>cars.</em></h1>
        <p>Ask about a listing, arrange a visit, or tell us what you are looking for.</p>
      </section>
      <section className="bm-contact-grid">
        <div className="bm-contact-details">
          <span className="bm-public-eyebrow">NEW BILAL MOTORS</span>
          <h2>Come by or<br /><em>get in touch.</em></h2>
          <a className="bm-contact-card" href={`tel:${BUSINESS.phoneLocal}`}><span className="bm-contact-icon">↗</span><span><small>CALL THE SHOWROOM</small><strong>{BUSINESS.phoneDisplay}</strong></span></a>
          <a className="bm-contact-card" href={`https://wa.me/${BUSINESS.whatsappNumber}`} target="_blank" rel="noreferrer"><span className="bm-contact-icon">◉</span><span><small>WHATSAPP</small><strong>Message our team</strong></span></a>
          <a className="bm-contact-card" href={mapUrl} target="_blank" rel="noreferrer"><span className="bm-contact-icon">⌖</span><span><small>SHOWROOM ADDRESS</small><strong>{BUSINESS.address}</strong></span></a>
          <div className="bm-contact-people"><small>MORE WAYS TO REACH OUR TEAM</small>{contacts.map((person) => <a key={person.phone} href={`tel:${person.phone}`}><span>{person.name}</span><strong>{person.phone}</strong></a>)}</div>
        </div>
        <div className="bm-contact-form-wrap">
          <h2>Send us a <em>message</em></h2>
          <p>Send your question to our team. Your enquiry is saved for follow-up, and WhatsApp is available too.</p>
          <form className="bm-contact-form" onSubmit={sendMessage}>
            <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></label>
            <label>Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required /></label>
            <label>What can we help with?<textarea rows="5" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask about a car or arrange a visit" required /></label>
            <button className="bm-public-button" type="submit" disabled={sending}>{sending ? "Sending…" : "Send enquiry and open WhatsApp"} <span aria-hidden="true">↗</span></button>
            {notice && <p role="status">{notice}</p>}
          </form>
          <div className="bm-contact-map"><iframe title="New Bilal Motors location map" src={`https://maps.google.com/maps?q=${BUSINESS.mapLatitude},${BUSINESS.mapLongitude}&z=16&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></div>
        </div>
      </section>
    </main>
  );
}
