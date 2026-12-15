import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutGrid,
  Receipt,
  Clock,
  Box,
  BarChart2,
  Users,
  Sparkles,
  Settings,
  ScanText,
} from 'lucide-react';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import TransaksiKasir from './pages/shared/TransaksiKasir';
import RiwayatTransaksi from './pages/shared/RiwayatTransaksi';
import StokSparepart from './pages/shared/StokSparepart';
import LaporanTransaksi from './pages/shared/LaporanTransaksi';
import OcrNotaKasir from './pages/kasir/OcrNotaKasir';
import DashboardOwner from './pages/owner/DashboardOwner';
import KelolaAkunKasir from './pages/owner/KelolaAkunKasir';
import DeteksiAnomali from './pages/owner/DeteksiAnomali';
import Pengaturan from './pages/owner/Pengaturan';

const ANOMALY_STORAGE_KEY = 'mandalika_owner_anomalies_v2';

function getPendingAnomalyCount() {
  try {
    const raw = localStorage.getItem(ANOMALY_STORAGE_KEY);
    if (!raw) return 5;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return 0;
    return parsed.filter((item) => item.status === 'Belum Ditinjau').length;
  } catch {
    return 0;
  }
}

const kasirMenus = [
  { label: 'Main Dashboard', path: '/kasir/dashboard', icon: LayoutGrid },
  { label: 'Pembayaran Kasir', path: '/kasir/transaksi', icon: Receipt },
  { label: 'Scan OCR Nota', path: '/kasir/ocr-nota', icon: ScanText },
  { label: 'Riwayat Transaksi', path: '/riwayat', icon: Clock },
  { label: 'Suku Cadang', path: '/stok', icon: Box },
  { label: 'Laporan Transaksi', path: '/laporan', icon: BarChart2 },
];

function RoleAwareLayout({ anomalyBadge }) {
  const user = JSON.parse(localStorage.getItem('user'));
  const isOwner = user?.role === 'owner';

  const ownerMenus = [
    { label: 'Main Dashboard', path: '/owner/dashboard', icon: LayoutGrid },
    { label: 'Pembayaran Kasir', path: '/kasir/transaksi', icon: Receipt },
    { label: 'Riwayat Transaksi', path: '/riwayat', icon: Clock },
    { label: 'Suku Cadang', path: '/stok', icon: Box },
    { label: 'Laporan Transaksi', path: '/laporan', icon: BarChart2 },
    { label: 'Kelola Akun Kasir', path: '/owner/akun', icon: Users },
    {
      label: 'Deteksi Anomali',
      path: '/owner/anomali',
      icon: Sparkles,
      badge: anomalyBadge,
    },
    { label: 'Pengaturan', path: '/owner/pengaturan', icon: Settings },
  ];

  return (
    <DashboardLayout
      roleLabel={isOwner ? 'Owner' : 'Kasir'}
      menus={isOwner ? ownerMenus : kasirMenus}
    />
  );
}

export default function App() {
  const [anomalyBadge, setAnomalyBadge] = useState(() => getPendingAnomalyCount());

  useEffect(() => {
    const syncBadge = () => {
      setAnomalyBadge(getPendingAnomalyCount());
    };

    syncBadge();
    window.addEventListener('storage', syncBadge);
    window.addEventListener('anomalies-updated', syncBadge);

    const interval = setInterval(syncBadge, 1000);
    return () => {
      window.removeEventListener('storage', syncBadge);
      window.removeEventListener('anomalies-updated', syncBadge);
      clearInterval(interval);
    };
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Rute Publik */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Satu Layout Persisten untuk Semua Halaman Terproteksi */}
        <Route element={<ProtectedRoute allowedRoles={['kasir', 'owner']} />}>
          <Route element={<RoleAwareLayout anomalyBadge={anomalyBadge} />}>
            <Route path="/kasir/dashboard" element={<DashboardOwner />} />
            <Route path="/kasir/transaksi" element={<TransaksiKasir />} />
            <Route path="/riwayat" element={<RiwayatTransaksi />} />
            <Route path="/stok" element={<StokSparepart />} />
            <Route path="/laporan" element={<LaporanTransaksi />} />

            {/* Rute Khusus Kasir */}
            <Route element={<ProtectedRoute allowedRoles={['kasir']} />}>
              <Route path="/kasir/ocr-nota" element={<OcrNotaKasir />} />
            </Route>

            {/* Rute Khusus Owner */}
            <Route element={<ProtectedRoute allowedRoles={['owner']} />}>
              <Route path="/owner/dashboard" element={<DashboardOwner />} />
              <Route path="/owner/akun" element={<KelolaAkunKasir />} />
              <Route path="/owner/anomali" element={<DeteksiAnomali />} />
              <Route path="/owner/pengaturan" element={<Pengaturan />} />
            </Route>
          </Route>
        </Route>

        {/* Fallback rute tidak dikenal */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}