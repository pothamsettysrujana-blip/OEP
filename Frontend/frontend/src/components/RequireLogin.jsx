import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function RequireLogin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  if (!user) return <Navigate to="/auth?role=user&mode=login" replace />;
  return children;
}