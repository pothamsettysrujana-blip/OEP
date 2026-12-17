import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";
import { payForBooking } from "../payment";

export default function Payment() {
  const { bid } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [b, setB] = useState(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get(`/user/bookings/${bid}`)
      .then((r) => {
        setB(r.data.booking);
        if (r.data.booking.payment_status === "Paid") setDone(true);
      })
      .catch((e) => setError(errMsg(e)));
  }, [bid]);

  const pay = async () => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const paid = await payForBooking(Number(bid), user);
      if (paid) setDone(true);
      else setInfo("Payment cancelled. You can try again.");
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (!b) return error ? <p className="err">{error}</p> : <p>Loading...</p>;

  if (done) {
    return (
      <div className="card form wide center">
        <h1>✅</h1>
        <h2>Payment Successful</h2>
        <p>Booking #{b.booking_id} is confirmed.</p>
        <button className="btn" onClick={() => nav("/my-bookings")}>Go to My Bookings</button>
      </div>
    );
  }

  return (
    <>
      <Link to="/my-bookings">← My bookings</Link>
      <div className="card form wide">
        <h2>Complete Payment</h2>
        <p>#{b.booking_id} {b.category_name} ({b.package_name})</p>
        <p>📅 {b.event_date} &nbsp; 📍 {b.venue} &nbsp; 👥 {b.guests}</p>
        <h2>₹{b.total_amount.toLocaleString("en-IN")}</h2>
        {error && <p className="err">{error}</p>}
        {info && <p>{info}</p>}
        <button className="btn" onClick={pay} disabled={busy}>
          {busy ? "Opening payment..." : `Pay ₹${b.total_amount.toLocaleString("en-IN")}`}
        </button>
        <p className="secure">🔒 Secure payment by Razorpay</p>
      </div>
    </>
  );
}