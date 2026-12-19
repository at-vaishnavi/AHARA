import axios from 'axios';

export const TOKEN_KEY = 'ahara_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach JWT Bearer token to every outgoing request if present
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access errors
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Clear expired/invalid token on 401 Unauthorized responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const reqUrl = error.config?.url || '';
      // Avoid clearing during login/register error responses
      if (!reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/register')) {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          // Ignore storage errors
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
