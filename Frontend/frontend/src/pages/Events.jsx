import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errMsg } from "../api";

export default function Home() {
  const [cats, setCats] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/categories")
      .then((r) => setCats(r.data.categories))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading events...</p>;
  if (error) return <p className="err">{error}</p>;

  return (
    <>
      <h1><center>Plan Your Perfect Event</center></h1>
      <div className="grid">
        {cats.map((c) => (
          <Link key={c.category_id} to={`/category/${c.category_id}`} className="card cat">
            <h3>{c.name}</h3>
            <p>{c.description}</p>
            {c.starting_price && (
              <strong>From ₹{c.starting_price.toLocaleString("en-IN")}</strong>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}