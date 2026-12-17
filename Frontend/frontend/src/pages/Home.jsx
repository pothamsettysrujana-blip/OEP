import { Link } from "react-router-dom";

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Make Every Moment Magical...</h1>
        <p>Pick an event, choose a package, book your date and pay securely.</p>
        <Link to="/events" className="btn">Browse events</Link>
      </section>
      <div className="steps">
        <div className="card"><h3>1. Choose</h3><p>Select your event type and package.</p></div>
        <div className="card"><h3>2. Book</h3><p>Pick a date, venue and number of guests.</p></div>
        <div className="card"><h3>3. Pay</h3><p>Pay securely with Razorpay and download your receipt.</p></div>
      </div>
    </>
  );
}