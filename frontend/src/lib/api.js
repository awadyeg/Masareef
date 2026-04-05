import axios from "axios";

const API = axios.create({
  baseURL: `${process.env.REACT_APP_BACKEND_URL}/api`,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Auto-refresh on 401
let isRefreshing = false;
let refreshQueue = [];

API.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && !original.url?.includes("/auth/")) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject, config: original });
        });
      }
      original._retry = true;
      isRefreshing = true;
      try {
        await axios.post(`${process.env.REACT_APP_BACKEND_URL}/api/auth/refresh`, {}, { withCredentials: true });
        refreshQueue.forEach(({ resolve, config }) => resolve(API(config)));
        refreshQueue = [];
        isRefreshing = false;
        return API(original);
      } catch {
        refreshQueue.forEach(({ reject }) => reject(error));
        refreshQueue = [];
        isRefreshing = false;
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  }
);

export function formatApiError(err) {
  // Handle full error object (from catch block)
  if (err && err.response) {
    const detail = err.response.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail))
      return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
    if (detail && typeof detail.msg === "string") return detail.msg;
    if (detail != null) return String(detail);
    return err.response.data?.message || `Error ${err.response.status}`;
  }
  // Handle plain detail string (backward compat)
  if (typeof err === "string") return err;
  // Network error
  if (err && err.message) return err.message === "Network Error" ? "Network error. Check your connection." : err.message;
  if (err == null) return "Something went wrong. Please try again.";
  return String(err);
}

export default API;
