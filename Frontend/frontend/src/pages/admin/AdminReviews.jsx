import { useEffect, useState } from "react";
import api, { errMsg } from "../../api";

export default function AdminReviews() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get("/admin/reviews");
      setRows(data.reviews);
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!window.confirm("Delete this review?")) return;
    try {
      await api.delete(`/admin/reviews/${id}`);
      setMsg({ type: "ok", text: "Review deleted" });
    } catch (e) {
      setMsg({ type: "err", text: errMsg(e) });
    }
    load();
  };

  if (loading) return <p>Loading...</p>;

  return (
    <>
      <h2>Reviews</h2>
      {msg.text && <p className={msg.type}>{msg.text}</p>}
      {rows.length === 0 && <p>No reviews yet.</p>}
      {rows.map((r) => (
        <div key={r.review_id} className="card booking">
          <div className="row">
            <h3>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</h3>
            <button className="btn small danger" onClick={() => remove(r.review_id)}>Delete</button>
          </div>
          <p>{r.comment || <em>No comment</em>}</p>
          <small>{r.user_name} · {r.category_name} · {r.created_at?.slice(0, 10)}</small>
        </div>
      ))}
    </>
  );
}