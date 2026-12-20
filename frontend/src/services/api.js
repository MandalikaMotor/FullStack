import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : 'https://fullstack-production-54743a86.up.railway.app/api'),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Otomatis menyisipkan token jika backend sudah menerapkan JWT
api.interceptors.request.use((config) => {
  const user = JSON.parse(localStorage.getItem('user'));
  if (user?.token) {
    config.headers.Authorization = `Bearer ${user.token}`;
  }
  return config;
});

export default api;

