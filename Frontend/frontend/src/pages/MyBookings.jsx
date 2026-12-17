import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errMsg } from "../api";

function ReviewBox({ bookingId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  const send = async () => {
    try {
      await api.post("/user/reviews", { booking_id: bookingId, rating: Number(rating), comment });
      onDone();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="review">
      {error && <p className="err">{error}</p>}
      <select value={rating} onChange={(e) => setRating(e.target.value)}>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
      </select>
      <input placeholder="Your review (optional)" value={comment}
        onChange={(e) => setComment(e.target.value)} maxLength={500} />
      <button className="btn small" onClick={send}>Submit review</button>
    </div>
  );
}

export default function MyBookings() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [reviewed, setReviewed] = useState([]);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [b, r] = await Promise.all([api.get("/user/bookings"), api.get("/user/reviews")]);
      setRows(b.data.bookings);
      setReviewed(r.data.reviews.map((x) => x.booking_id));
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const pay = (b) => nav(`/pay/${b.booking_id}`);

  const cancel = async (b) => {
    const note = b.payment_status === "Paid" ? " Refunds are not automatic, contact support." : "";
    if (!window.confirm(`Cancel this booking?${note}`)) return;
    try {
      await api.put(`/user/bookings/${b.booking_id}/cancel`);
      setMsg({ type: "ok", text: "Booking cancelled" });
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    }
    load();
  };

  const receipt = async (id) => {
    try {
      const r = await api.get(`/user/bookings/${id}/receipt`, { responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `receipt_${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setMsg({ type: "err", text: "Could not download receipt" });
    }
  };

  if (loading) return <p>Loading...</p>;

  return (
    <>
      <h1>My Bookings</h1>
      {msg.text && <p className={msg.type}>{msg.text}</p>}
      {rows.length === 0 && <p>No bookings yet.</p>}
      {rows.map((b) => {
        const paid = b.payment_status === "Paid";
        return (
          <div key={b.booking_id} className="card booking">
            <div className="row">
              <h3>#{b.booking_id} {b.category_name} ({b.package_name})</h3>
              <span className={`badge ${b.status}`}>{b.status}</span>
            </div>
            <p>📅 {b.event_date} &nbsp; 📍 {b.venue} &nbsp; 👥 {b.guests}</p>
            <p><strong>₹{b.total_amount.toLocaleString("en-IN")}</strong>
              {" "}· Payment: {b.payment_status || "Not paid"}</p>
            <div className="actions">
              {b.status === "Pending" && !paid && (
                <button className="btn small" onClick={() => pay(b)}>Pay now</button>
              )}
              {paid && <button className="btn small" onClick={() => receipt(b.booking_id)}>Receipt PDF</button>}
              {(b.status === "Pending" || b.status === "Confirmed") && (
                <button className="btn small danger" onClick={() => cancel(b)}>Cancel</button>
              )}
            </div>
            {b.status === "Completed" && !reviewed.includes(b.booking_id) && (
              <ReviewBox bookingId={b.booking_id} onDone={load} />
            )}
            {b.status === "Completed" && reviewed.includes(b.booking_id) && (
              <p className="ok">Thanks for your review ✔</p>
            )}
          </div>
        );
      })}
    </>
  );
}