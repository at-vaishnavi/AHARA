import axios from 'axios';

// Base Axios instance prepared for Phase 2 backend integration.
// Set VITE_API_URL in client/.env when the Express server is ready.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
