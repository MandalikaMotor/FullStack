import axios from 'axios';

export function getApiOrigin() {
  const raw = (import.meta.env?.VITE_API_URL || 'http://localhost:3000').trim();
  return raw.replace(/\/api\/?$/i, '').replace(/\/+$/, '');
}

export function getAuthToken() {
  try {
    const direct = localStorage.getItem('token') || localStorage.getItem('accessToken');
    if (direct) return direct;
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    return user?.token || user?.accessToken || '';
  } catch {
    return '';
  }
}

export function getApiErrorMessage(error, fallback = 'Terjadi kesalahan pada server.') {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.detail ||
    error?.message ||
    fallback
  );
}

const api = axios.create({
  baseURL: `${getApiOrigin()}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Otomatis menyisipkan token JWT dari localStorage pada setiap request
api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
