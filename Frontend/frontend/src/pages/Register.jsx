import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../api";

export default function Register({ role }) {
  const nav = useNavigate();
  const isAdmin = role === "admin";
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "", email: "", phone: "", password: "", admin_key: "",
  });
  const [otp, setOtp] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      if (step === 1) {
        await api.post(`/${role}/register`, form);
        setStep(2);
        setMsg({ type: "ok", text: "OTP sent to your email" });
      } else {
        await api.post(`/${role}/verify-otp`, { otp });
        nav(isAdmin ? "/admin/login" : "/login");
      }
    } catch (err) {
      setMsg({ type: "err", text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{isAdmin ? "Admin" : "User"} Register</h2>
      {msg.text && <p className={msg.type}>{msg.text}</p>}

      {step === 1 ? (
        <>
          <input name="name" placeholder="Full name" value={form.name} onChange={change} required />
          <input name="email" type="email" placeholder="Email" value={form.email} onChange={change} required />
          {!isAdmin && (
            <input name="phone" placeholder="Phone (10 digits)" value={form.phone} onChange={change} maxLength={10} />
          )}
          <input name="password" type="password" placeholder="Password (min 6)" value={form.password} onChange={change} required />
          {isAdmin && (
            <input name="admin_key" type="password" placeholder="Admin key" value={form.admin_key} onChange={change} required />
          )}
        </>
      ) : (
        <input placeholder="Enter OTP from email" value={otp} onChange={(e) => setOtp(e.target.value)} required />
      )}

      <button className="btn" disabled={busy}>
        {busy ? "Please wait..." : step === 1 ? "Send OTP" : "Verify & Register"}
      </button>
      <p>Already registered? <Link to={isAdmin ? "/admin/login" : "/login"}>Login</Link></p>
    </form>
  );
}