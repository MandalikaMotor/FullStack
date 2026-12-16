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

import DashboardKasir from './pages/kasir/DashboardKasir';
import OcrNotaKasir from './pages/kasir/OcrNotaKasir';

import DashboardOwner from './pages/owner/DashboardOwner';
import KelolaAkunKasir from './pages/owner/KelolaAkunKasir';
import DeteksiAnomali from './pages/owner/DeteksiAnomali';
import Pengaturan from './pages/owner/Pengaturan';

import { getAnomalies } from './services/anomalyService';

const kasirMenus = [
  { label: 'Main Dashboard', path: '/kasir/dashboard', icon: LayoutGrid },
  { label: 'Pembayaran Kasir', path: '/kasir/transaksi', icon: Receipt },
  { label: 'Scan OCR Nota', path: '/kasir/ocr-nota', icon: ScanText },
  { label: 'Riwayat Transaksi', path: '/riwayat', icon: Clock },
  { label: 'Suku Cadang', path: '/stok', icon: Box },
  { label: 'Laporan Transaksi', path: '/laporan', icon: BarChart2 },
];

function RoleAwareLayout() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  })();

  const isOwner = user?.role === 'owner';
  const [anomalyBadge, setAnomalyBadge] = useState(0);

  useEffect(() => {
    if (!isOwner) return;

    let active = true;
    let requestId = 0;

    const syncBadge = async () => {
      const currentRequest = ++requestId;

      try {
        const data = await getAnomalies(30);

        if (active && currentRequest === requestId) {
          setAnomalyBadge(
            Number(data?.summary?.pending_anomalies || 0)
          );
        }
      } catch (error) {
        console.warn(
          'Gagal mengambil notifikasi anomali:',
          error.message
        );
      }
    };

    syncBadge();

    window.addEventListener('storage', syncBadge);
    window.addEventListener('anomalies-updated', syncBadge);
    window.addEventListener('focus', syncBadge);

    const interval = setInterval(syncBadge, 15000);

    return () => {
      active = false;
      window.removeEventListener('storage', syncBadge);
      window.removeEventListener('anomalies-updated', syncBadge);
      window.removeEventListener('focus', syncBadge);
      clearInterval(interval);
    };
  }, [isOwner]);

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
      badge: anomalyBadge > 0 ? anomalyBadge : undefined,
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
  return (
    <BrowserRouter>
      <Routes>
        {/* Rute Publik */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Layout Persisten */}
        <Route
          element={
            <ProtectedRoute allowedRoles={['kasir', 'owner']} />
          }
        >
          <Route element={<RoleAwareLayout />}>
            {/* Rute Bersama */}
            <Route
              path="/riwayat"
              element={<RiwayatTransaksi />}
            />
            <Route
              path="/stok"
              element={<StokSparepart />}
            />
            <Route
              path="/laporan"
              element={<LaporanTransaksi />}
            />

            <Route path="/kasir/transaksi" element={<TransaksiKasir />} />

            {/* Rute Khusus Kasir */}
            <Route element={<ProtectedRoute allowedRoles={['kasir']} />}>
              <Route
                path="/kasir/dashboard"
                element={<DashboardKasir />}
              />
              <Route
                path="/kasir/ocr-nota"
                element={<OcrNotaKasir />}
              />
            </Route>

            {/* Rute Khusus Owner */}
            <Route element={<ProtectedRoute allowedRoles={['owner']} />}>
              <Route
                path="/owner/dashboard"
                element={<DashboardOwner />}
              />
              <Route
                path="/owner/akun"
                element={<KelolaAkunKasir />}
              />
              <Route
                path="/owner/anomali"
                element={<DeteksiAnomali />}
              />
              <Route
                path="/owner/pengaturan"
                element={<Pengaturan />}
              />
            </Route>
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
