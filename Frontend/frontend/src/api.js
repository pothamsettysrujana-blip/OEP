import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000",
  withCredentials: true,
});

export const errMsg = (e) =>
  e.response?.data?.error || e.message || "Something went wrong";
export default api;