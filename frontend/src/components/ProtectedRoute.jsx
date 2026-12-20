import { Navigate, Outlet } from 'react-router-dom';
import { getAuthToken } from '../services/api';

export default function ProtectedRoute({ allowedRoles }) {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  })();

  const token = getAuthToken();

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Jika kasir mencoba membuka URL khusus owner, kembalikan ke halaman kasir
    return <Navigate to="/kasir/transaksi" replace />;
  }

  return <Outlet />;
}
