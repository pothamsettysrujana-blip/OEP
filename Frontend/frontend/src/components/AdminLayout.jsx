import { NavLink, Outlet } from "react-router-dom";

export default function AdminLayout() {
  return (
    <>
      <h1>Admin Panel</h1>
      <div className="subnav">
        <NavLink to="/admin" end>Dashboard</NavLink>
        <NavLink to="/admin/bookings">Bookings</NavLink>
        <NavLink to="/admin/categories">Categories & Packages</NavLink>
        <NavLink to="/admin/reviews">Reviews</NavLink>
      </div>
      <Outlet />
    </>
  );
}