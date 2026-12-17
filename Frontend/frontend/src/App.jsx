import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import RequireUser from "./components/RequireUser";
import RequireAdmin from "./components/RequireAdmin";
import AdminLayout from "./components/AdminLayout";
import Home from "./pages/Home";
import Events from "./pages/Events";
import CategoryDetails from "./pages/CategoryDetails";
import Auth from "./pages/Auth";
import Booking from "./pages/Booking";
import Payment from "./pages/Payment";
import MyBookings from "./pages/MyBookings";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminReviews from "./pages/admin/AdminReviews";
import RequireLogin from "./components/RequireLogin";

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<RequireLogin><Home /></RequireLogin>} />
          <Route path="/events" element={<RequireLogin><Events /></RequireLogin>} />
          <Route path="/category/:id" element={<RequireLogin><CategoryDetails /></RequireLogin>} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/login" element={<Navigate to="/auth?role=user&mode=login" replace />} />
          <Route path="/register" element={<Navigate to="/auth?role=user&mode=register" replace />} />
          <Route path="/admin/login" element={<Navigate to="/auth?role=admin&mode=login" replace />} />
          <Route path="/admin/register" element={<Navigate to="/auth?role=admin&mode=register" replace />} />
          <Route path="/book/:pid" element={<RequireUser><Booking /></RequireUser>} />
          <Route path="/pay/:bid" element={<RequireUser><Payment /></RequireUser>} />
          <Route path="/my-bookings" element={<RequireUser><MyBookings /></RequireUser>} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<AdminDashboard />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="reviews" element={<AdminReviews />} />
          </Route>
          <Route path="*" element={<h2>Page not found</h2>} />
        </Routes>
      </main>
    </>
  );
}