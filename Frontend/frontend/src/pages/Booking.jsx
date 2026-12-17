import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";


function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function Booking() {
  const { pid } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [pkg, setPkg] = useState(null);
  const [form, setForm] = useState({ event_date: "", venue: "", guests: "", notes: "" });
  const [avail, setAvail] = useState(null);
  const [bookingId, setBookingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/packages/${pid}`)
      .then((r) => setPkg(r.data.package))
      .catch((e) => setError(errMsg(e)));
  }, [pid]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const changeDate = async (e) => {
    const date = e.target.value;
    setForm({ ...form, event_date: date });
    setAvail(null);
    if (!date) return;
    try {
      const { data } = await api.get("/availability", { params: { date } });
      setAvail(data);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      let id = bookingId;
      if (!id) {
        const { data } = await api.post("/user/bookings", {
          package_id: Number(pid),
          ...form,
          guests: Number(form.guests),
        });
        id = data.booking_id;
        setBookingId(id);
      }
      nav(`/pay/${id}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!pkg) return error ? <p className="err">{error}</p> : <p>Loading...</p>;
  const full = avail && !avail.available;

  return (
    <>
      <Link to={`/category/${pkg.category_id}`}>← Back</Link>
      <form className="card form wide" onSubmit={submit}>
        <h2>Book {pkg.category_name} - {pkg.name}</h2>
        <h3>₹{pkg.price.toLocaleString("en-IN")}</h3>
        {error && <p className="err">{error}</p>}

        <label>Event date</label>
        <input type="date" name="event_date" min={tomorrow()} value={form.event_date}
          onChange={changeDate} disabled={!!bookingId} required />
        {avail && (
          <p className={avail.available ? "ok" : "err"}>
            {avail.available
              ? `Available (${avail.max - avail.booked} slots left)`
              : "This date is fully booked, choose another date"}
          </p>
        )}

        <label>Venue</label>
        <input name="venue" placeholder="Venue / city" value={form.venue}
          onChange={change} disabled={!!bookingId} required />
        <label>Number of guests</label>
        <input name="guests" type="number" min="1" max="5000" value={form.guests}
          onChange={change} disabled={!!bookingId} required />
        <label>Notes (optional)</label>
        <input name="notes" placeholder="Any special request" value={form.notes}
          onChange={change} disabled={!!bookingId} />

        <button className="btn" disabled={busy || full}>
          {busy ? "Please wait..." : bookingId ? "Retry payment" : "Book & Pay"}
        </button>
      </form>
    </>
  );
}