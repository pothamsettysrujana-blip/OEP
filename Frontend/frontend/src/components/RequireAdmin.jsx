import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  if (!user || user.role !== "admin") return <Navigate to="/admin/login" replace />;
  return children;
}