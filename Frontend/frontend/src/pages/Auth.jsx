import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import api, { errMsg } from "../api";
import { useAuth } from "../AuthContext";

export default function Auth() {
  const nav = useNavigate();
    const { user, setUser, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const role = params.get("role") === "admin" ? "admin" : "user";
  const mode = ["register", "forgot"].includes(params.get("mode")) ? params.get("mode") : "login";
  const isAdmin = role === "admin";

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", admin_key: "" });
  const [otp, setOtp] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const go = (r, m) => {
    setParams({ role: r, mode: m });
    setStep(1);
    setOtp("");
    setForm((f) => ({ ...f, password: "", admin_key: "" }));
    setMsg({ type: "", text: "" });
  };

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      if (mode === "login") {
        const { data } = await api.post(`/${role}/login`, { email: form.email, password: form.password });
        setUser({ name: data.name, role: data.role });
        nav(isAdmin ? "/admin" : "/");
      } else if (mode === "register") {
        if (step === 1) {
          await api.post(`/${role}/register`, form);
          setStep(2);
          setMsg({ type: "ok", text: "OTP sent to your email" });
        } else {
          const { data } = await api.post(`/${role}/verify-otp`, { otp });
          setUser({ name: data.name, role: data.role });
          nav(isAdmin ? "/admin" : "/");
        }
      } else if (step === 1) {
        const { data } = await api.post(`/${role}/forgot-password`, { email: form.email });
        setStep(2);
        setMsg({ type: "ok", text: data.message });
      } else {
        await api.post(`/${role}/reset-password`, { otp, password: form.password });
        go(role, "login");
        setMsg({ type: "ok", text: "Password updated. Please login." });
      }
    } catch (err) {
      setMsg({ type: "err", text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  if (!loading && user) return <Navigate to={user.role === "admin" ? "/admin" : "/"} replace />;
  const title = mode === "login" ? "Login" : mode === "register" ? "Register" : "Reset password";
  const button =
    mode === "login" ? "Login"
    : mode === "register" ? (step === 1 ? "Send OTP" : "Verify & Register")
    : step === 1 ? "Send OTP" : "Reset password";

  return (
    <form className="card form" onSubmit={submit}>
      <div className="seg">
        {["user", "admin"].map((r) => (
          <button type="button" key={r} className={role === r ? "on" : ""} onClick={() => go(r, mode)}>
            {r === "user" ? "User" : "Admin"}
          </button>
        ))}
      </div>
      <div className="seg">
        <button type="button" className={mode !== "register" ? "on" : ""} onClick={() => go(role, "login")}>Login</button>
        <button type="button" className={mode === "register" ? "on" : ""} onClick={() => go(role, "register")}>Register</button>
      </div>

      <h2>{isAdmin ? "Admin" : "User"} {title}</h2>
      {msg.text && <p className={msg.type}>{msg.text}</p>}

      {mode === "login" && (
        <>
          <input name="email" type="email" placeholder="Email" value={form.email} onChange={change} required />
          <input name="password" type="password" placeholder="Password" value={form.password} onChange={change} required />
        </>
      )}

      {mode === "register" && step === 1 && (
        <>
          <input name="name" placeholder="Full name" value={form.name} onChange={change} required />
          <input name="email" type="email" placeholder="Email" value={form.email} onChange={change} required />
          {!isAdmin && (
            <input name="phone" placeholder="Phone (10 digits)" maxLength={10} value={form.phone} onChange={change} />
          )}
          <input name="password" type="password" placeholder="Password (min 6)" value={form.password} onChange={change} required />
          {isAdmin && (
            <input name="admin_key" type="password" placeholder="Admin key" value={form.admin_key} onChange={change} required />
          )}
        </>
      )}

      {mode === "forgot" && step === 1 && (
        <input name="email" type="email" placeholder="Registered email" value={form.email} onChange={change} required />
      )}

      {mode !== "login" && step === 2 && (
        <>
          <input placeholder="Enter OTP from email" value={otp} onChange={(e) => setOtp(e.target.value)} required />
          {mode === "forgot" && (
            <input name="password" type="password" placeholder="New password (min 6)" value={form.password} onChange={change} required />
          )}
        </>
      )}

      <button className="btn" disabled={busy}>{busy ? "Please wait..." : button}</button>

      {mode === "login" && (
        <button type="button" className="linkbtn" onClick={() => go(role, "forgot")}>Forgot password?</button>
      )}
      {mode === "forgot" && (
        <button type="button" className="linkbtn" onClick={() => go(role, "login")}>← Back to login</button>
      )}
    </form>
  );
}