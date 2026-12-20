import axios from 'axios';

export const TOKEN_KEY = 'ahara_token';
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

/**
 * Resolves a stored media URL or relative upload path (e.g. /uploads/donations/...)
 * while preserving external http(s), blob, and data URLs.
 */
export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:\/\/|blob:|data:)/i.test(url)) return url;
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_ORIGIN}${normalizedPath}`;
}

/**
 * Returns resolved image URLs for a donation, supporting both the multi-image
 * `imageUrls` array and legacy single `imageUrl` records.
 */
export function getDonationImages(item) {
  if (!item) return [];
  if (Array.isArray(item.imageUrls) && item.imageUrls.length > 0) {
    return item.imageUrls.filter(Boolean).map(resolveMediaUrl);
  }
  if (item.imageUrl) {
    return [resolveMediaUrl(item.imageUrl)];
  }
  return [];
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach JWT Bearer token to every outgoing request if present
api.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }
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
