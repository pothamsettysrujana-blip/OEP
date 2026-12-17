import { useEffect, useState } from "react";
import api, { errMsg } from "../../api";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AdminDashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/admin/stats")
      .then((r) => setS(r.data))
      .catch((e) => setError(errMsg(e)));
  }, []);

  if (error) return <p className="err">{error}</p>;
  if (!s) return <p>Loading...</p>;

  return (
    <>
      <div className="stats">
        <div className="card stat"><span>Users</span><h2>{s.total_users}</h2></div>
        <div className="card stat"><span>Bookings</span><h2>{s.total_bookings}</h2></div>
        <div className="card stat"><span>Revenue</span><h2>{inr(s.total_revenue)}</h2></div>
        <div className="card stat">
          <span>Reviews</span>
          <h2>{s.reviews.total ? `${s.reviews.average} ★` : "-"}</h2>
          <small>{s.reviews.total} total</small>
        </div>
      </div>

      <h3>Bookings by status</h3>
      <div className="stats">
        {Object.entries(s.bookings_by_status).map(([k, v]) => (
          <div key={k} className="card stat">
            <span className={`badge ${k}`}>{k}</span>
            <h2>{v}</h2>
          </div>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <h3>Top categories</h3>
          <table>
            <thead><tr><th>Category</th><th>Bookings</th><th>Revenue</th></tr></thead>
            <tbody>
              {s.top_categories.map((c) => (
                <tr key={c.name}><td>{c.name}</td><td>{c.bookings}</td><td>{inr(c.revenue)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>Monthly revenue</h3>
          {s.monthly_revenue.length === 0 && <p>No paid bookings yet.</p>}
          <table>
            <tbody>
              {s.monthly_revenue.map((m) => (
                <tr key={`${m.year}-${m.month}`}>
                  <td>{MONTHS[m.month - 1]} {m.year}</td><td>{inr(m.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Recent bookings</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>#</th><th>User</th><th>Category</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {s.recent_bookings.map((b) => (
                <tr key={b.booking_id}>
                  <td>{b.booking_id}</td><td>{b.user_name}</td><td>{b.category_name}</td>
                  <td>{inr(b.total_amount)}</td>
                  <td><span className={`badge ${b.status}`}>{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}