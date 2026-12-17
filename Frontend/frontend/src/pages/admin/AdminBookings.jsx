import { useEffect, useState } from "react";
import api, { errMsg } from "../../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function AdminBookings() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  const load = async (s = status) => {
    try {
      const { data } = await api.get("/admin/bookings", { params: s ? { status: s } : {} });
      setRows(data.bookings);
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line

  const filter = (e) => {
    setStatus(e.target.value);
    load(e.target.value);
  };

  const change = async (id, next) => {
    if (!window.confirm(`Mark booking #${id} as ${next}?`)) return;
    try {
      await api.put(`/admin/bookings/${id}/status`, { status: next });
      setMsg({ type: "ok", text: `Booking #${id} marked ${next}` });
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    }
    load();
  };

  if (loading) return <p>Loading...</p>;

  return (
    <>
      <div className="row">
        <h2>Bookings</h2>
        <select value={status} onChange={filter}>
          <option value="">All</option>
          {["Pending", "Confirmed", "Completed", "Cancelled"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {msg.text && <p className={msg.type}>{msg.text}</p>}
      {rows.length === 0 && <p>No bookings found.</p>}
      <div className="card scroll">
        <table>
          <thead>
            <tr><th>#</th><th>Customer</th><th>Event</th><th>Date</th><th>Venue</th>
              <th>Amount</th><th>Payment</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.booking_id}>
                <td>{b.booking_id}</td>
                <td>{b.user_name}<br /><small>{b.user_email}<br />{b.user_phone}</small></td>
                <td>{b.category_name}<br /><small>{b.package_name}</small></td>
                <td>{b.event_date}</td>
                <td>{b.venue}<br /><small>{b.guests} guests</small></td>
                <td>{inr(b.total_amount)}</td>
                <td>{b.payment_status || "Not paid"}</td>
                <td><span className={`badge ${b.status}`}>{b.status}</span></td>
                <td className="actions">
                  {b.status === "Pending" && (
                    <button className="btn small" onClick={() => change(b.booking_id, "Confirmed")}>Confirm</button>
                  )}
                  {b.status === "Confirmed" && (
                    <button className="btn small" onClick={() => change(b.booking_id, "Completed")}>Complete</button>
                  )}
                  {(b.status === "Pending" || b.status === "Confirmed") && (
                    <button className="btn small danger" onClick={() => change(b.booking_id, "Cancelled")}>Cancel</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}