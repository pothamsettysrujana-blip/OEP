import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";

export default function Login({ role }) {
  const nav = useNavigate();
  const { setUser } = useAuth();
  const isAdmin = role === "admin";
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/${role}/login`, form);
      setUser({ name: data.name, role: data.role });
            nav(isAdmin ? "/admin" : "/");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{isAdmin ? "Admin" : "User"} Login</h2>
      {error && <p className="err">{error}</p>}
      <input type="email" placeholder="Email" value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      <input type="password" placeholder="Password" value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })} required />
      <button className="btn" disabled={busy}>{busy ? "Please wait..." : "Login"}</button>
      <p>New here? <Link to={isAdmin ? "/admin/register" : "/register"}>Register</Link></p>
    </form>
  );
}