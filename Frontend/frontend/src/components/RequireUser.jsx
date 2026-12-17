import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function RequireUser({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "user") return <Navigate to="/" replace />;
  return children;
}