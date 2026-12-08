import { Navigate, Outlet } from 'react-router-dom';

export default function ProtectedRoute({ allowedRoles }) {
  const user = JSON.parse(localStorage.getItem('user'));

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Jika kasir mencoba membuka URL khusus owner, kembalikan ke halaman kasir
    return <Navigate to="/kasir/transaksi" replace />;
  }

  return <Outlet />;
}