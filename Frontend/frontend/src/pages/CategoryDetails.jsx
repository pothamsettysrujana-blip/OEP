import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";

export default function CategoryDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/categories/${id}`)
      .then((r) => setData(r.data))
      .catch((e) => setError(errMsg(e)));
  }, [id]);

  const book = (pid) => {
    if (!user) return nav("/login");
    if (user.role !== "user") return alert("Please login as a user to book");
    nav(`/book/${pid}`);
  };

  if (error) return <p className="err">{error}</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <>
      <Link to="/events">← All events</Link>
      <h1>{data.category.name}</h1>
      <p>{data.category.description}</p>
      <div className="grid">
        {data.packages.map((p) => (
          <div key={p.package_id} className="card pkg">
            <h3>{p.name}</h3>
            <h2>₹{p.price.toLocaleString("en-IN")}</h2>
            <ul>
              {p.features_list.map((f) => <li key={f}>{f}</li>)}
            </ul>
            <button className="btn" onClick={() => book(p.package_id)}>Book Now</button>
          </div>
        ))}
      </div>
    </>
  );
}