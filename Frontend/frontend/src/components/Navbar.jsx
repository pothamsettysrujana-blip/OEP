import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    nav("/");
  };

  const initial = user?.name?.trim()?.[0]?.toUpperCase() || "?";

  return (
    <nav className="navbar">
      <Link to="/" className="brand">ZIVORA</Link>
      <div className="links">
        {user && <NavLink to="/" end>Home</NavLink>}
        {user && <NavLink to="/events">Events</NavLink>}
        {user?.role === "user" && <NavLink to="/my-bookings">My Bookings</NavLink>}
        {user?.role === "admin" && <NavLink to="/admin">Admin Panel</NavLink>}

        {user ? (
          <div className="profile" ref={ref}>
            <button className="avatar" onClick={() => setOpen(!open)} title="Profile">{initial}</button>
            {open && (
              <div className="menu">
                <div className="menu-head">
                  <strong>{user.name}</strong>
                  <small>{user.role === "admin" ? "Administrator" : "User"}</small>
                </div>
                {user.role === "user" && (
                  <Link to="/my-bookings" onClick={() => setOpen(false)}>My Bookings</Link>
                )}
                {user.role === "admin" && (
                  <Link to="/admin" onClick={() => setOpen(false)}>Admin Panel</Link>
                )}
                <button onClick={handleLogout}>Logout</button>
              </div>
            )}
          </div>
        ) : (
          <Link to="/auth?role=user&mode=login" className="btn small loginbtn">Login / Register</Link>
        )}
      </div>
    </nav>
  );
}