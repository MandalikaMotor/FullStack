import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ChevronLeft, ChevronRight, CheckCircle2, Clock } from 'lucide-react';
import { getSpareparts, fetchSparepartsFromApi } from '../utils/sparepartStore';
import { getAuthToken } from '../services/api';
import { fetchAnomalies } from '../services/aiAnomalyService';
import logoMandalika from '/public/logo-mandalika.png';

const ANOMALY_STORAGE_KEY = 'mandalika_owner_anomalies_v3';

export default function DashboardLayout({ roleLabel, menus }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [unreviewedAnomalyCount, setUnreviewedAnomalyCount] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const location = useLocation();
  const navigate = useNavigate();

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  })();

  const displayName = user.username || user.name || roleLabel || 'Pengguna';
  const usernameInitial = displayName.trim().charAt(0).toUpperCase() || 'U';
  const isOwner = user.role === 'owner';

  useEffect(() => {
    let active = true;
    const syncLowStock = () => {
      const items = getSpareparts();
      if (active) {
        setLowStockCount(items.filter((i) => i.stok < i.minStok).length);
      }
    };
    syncLowStock();

    if (getAuthToken()) {
      fetchSparepartsFromApi().catch(() => {});
    }

    window.addEventListener('spareparts-updated', syncLowStock);
    return () => {
      active = false;
      window.removeEventListener('spareparts-updated', syncLowStock);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const syncAnomalies = () => {
      try {
        const raw = localStorage.getItem(ANOMALY_STORAGE_KEY);
        if (!raw) {
          if (active) setUnreviewedAnomalyCount(0);
          return;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          if (active) setUnreviewedAnomalyCount(0);
          return;
        }
        if (active) {
          setUnreviewedAnomalyCount(
            parsed.filter((item) => item.status === 'Belum Ditinjau').length
          );
        }
      } catch {
        if (active) setUnreviewedAnomalyCount(0);
      }
    };

    syncAnomalies();

    if (isOwner && getAuthToken()) {
      fetchAnomalies(30)
        .then((list) => {
          if (!active || !Array.isArray(list)) return;
          localStorage.setItem(ANOMALY_STORAGE_KEY, JSON.stringify(list));
          setUnreviewedAnomalyCount(
            list.filter((item) => item.status === 'Belum Ditinjau').length
          );
        })
        .catch(() => {});
    }

    window.addEventListener('storage', syncAnomalies);
    window.addEventListener('anomalies-updated', syncAnomalies);
    return () => {
      active = false;
      window.removeEventListener('storage', syncAnomalies);
      window.removeEventListener('anomalies-updated', syncAnomalies);
    };
  }, [location.pathname, isOwner]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const realtimeClock = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace(/\./g, ':');

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('accessToken');
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F4F5F7] text-[#260000]">
      {/* Top Bar Khusus Mobile (Sticky di Atas) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-white text-[#260000] px-4 py-3 border-b border-[#260000]/10 shadow-[0_2px_8px_rgba(38,0,0,0.05)]">
        <div className="flex items-center gap-2.5">
          <img
            src={logoMandalika}
            alt="Mandalika Motor"
            className="w-8 h-8 rounded-lg object-contain shrink-0"
          />
          <span className="font-extrabold text-[#260000] text-sm">Mandalika Motor</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-extrabold text-[#8C0000] tabular-nums">
            {realtimeClock} WIB
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 text-[#8C0000] cursor-pointer"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>

      {/* SIDEBAR PUTIH DENGAN GARIS BATAS & SHADOW HALUS */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 flex w-full max-w-xs' : 'hidden'
        } md:sticky md:top-0 md:h-screen md:flex ${
          isCollapsed
            ? 'md:w-[84px] md:min-w-[84px] md:max-w-[84px]'
            : 'md:w-[268px] md:min-w-[268px] md:max-w-[268px]'
        } bg-white border-r border-[#260000]/10 shadow-[3px_0_14px_rgba(38,0,0,0.05)] text-[#260000] flex-col justify-between p-4 transition-[width,min-width,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 overflow-y-auto overflow-x-hidden md:z-20`}
      >
        <div>
          {/* Header Tombol Tutup di Mobile / Minimize-Expand Tanpa Background di Desktop */}
          <div
            className={`flex mb-3 ${
              isCollapsed ? 'justify-between md:justify-center' : 'justify-between md:justify-end'
            }`}
          >
            <span className="md:hidden text-xs font-extrabold text-[#260000]">
              Menu Navigasi
            </span>
            <button
              type="button"
              onClick={() => {
                if (mobileMenuOpen) {
                  setMobileMenuOpen(false);
                } else {
                  setIsCollapsed(!isCollapsed);
                }
              }}
              title={
                mobileMenuOpen
                  ? 'Tutup Menu'
                  : isCollapsed
                    ? 'Perluas Sidebar'
                    : 'Kecilkan Sidebar'
              }
              className="p-1.5 rounded-lg bg-transparent text-[#260000] hover:bg-[#260000]/8 transition-all duration-200 active:scale-95 cursor-pointer outline-none"
            >
              {mobileMenuOpen ? (
                <X size={18} className="text-[#260000]" />
              ) : isCollapsed ? (
                <ChevronRight size={18} className="text-[#260000]" />
              ) : (
                <ChevronLeft size={18} className="text-[#260000]" />
              )}
            </button>
          </div>

          {/* Box Profil Akun (Merah Gelap) */}
          <div className="mb-5">
            {!isCollapsed || mobileMenuOpen ? (
              <div className="bg-[#4A0000] border border-[#260000] rounded-xl p-4 text-white shadow-xs">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#FFE100] capitalize">{roleLabel}</p>
                  <span className="w-2 h-2 rounded-full bg-[#FFE100]" />
                </div>
                <h2 className="text-lg font-extrabold leading-tight mt-0.5 truncate">
                  {displayName}
                </h2>
                <p className="text-[11px] font-semibold text-white/80 mt-3 whitespace-nowrap">
                  {todayFormatted}
                </p>
              </div>
            ) : (
              <div
                title={`${displayName} (${roleLabel})`}
                className="w-12 h-12 mx-auto rounded-xl bg-[#4A0000] border border-[#260000] text-[#FFE100] font-black text-xl flex items-center justify-center shadow-xs transition-transform duration-200 hover:scale-105"
              >
                {usernameInitial}
              </div>
            )}
          </div>

          {/* Menu Navigasi Rata Kiri + Badge Angka di Ujung Kanan */}
          <nav className="space-y-1.5">
            {menus.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              const isStockMenu = item.path === '/stok';
              const isAnomalyMenu =
                item.path === '/owner/anomali' || item.path === '/deteksi-anomali';

              const badgeValue = isStockMenu
                ? lowStockCount
                : isAnomalyMenu
                  ? unreviewedAnomalyCount
                  : item.badge ?? 0;

              const hasAlert = badgeValue > 0;
              const useHighlightBadge = isStockMenu || isAnomalyMenu;
              const showCompactDesktop = isCollapsed && !mobileMenuOpen;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={
                    showCompactDesktop
                      ? hasAlert
                        ? `${item.label} (${badgeValue})`
                        : item.label
                      : ''
                  }
                  onClick={() => setMobileMenuOpen(false)}
                  className={`relative w-full flex items-center rounded-lg text-xs sm:text-sm transition-all duration-150 ${
                    showCompactDesktop
                      ? 'w-12 h-11 mx-auto justify-center px-0'
                      : 'h-10 justify-start px-3 gap-3'
                  } ${
                    active
                      ? 'bg-[#FFE100] text-[#260000] font-extrabold shadow-2xs'
                      : 'text-[#260000] font-semibold hover:bg-[#F4F5F7]'
                  }`}
                >
                  <Icon
                    size={18}
                    className={`shrink-0 ${active ? 'text-[#260000]' : 'text-[#8C0000]'}`}
                  />
                  {!showCompactDesktop && (
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  )}

                  {/* Badge Angka di Ujung Kanan saat Label Tampil */}
                  {!showCompactDesktop && hasAlert && (
                    <span
                      className={`ml-auto relative inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[10px] font-black tabular-nums shrink-0 ${
                        useHighlightBadge
                          ? 'bg-[#8C0000] text-[#FFE100]'
                          : active
                            ? 'bg-[#260000] text-[#FFE100]'
                            : 'bg-[#FFE100] text-[#260000]'
                      }`}
                    >
                      {useHighlightBadge && (
                        <span className="animate-ping absolute inset-0 rounded-md bg-[#8C0000] opacity-45" />
                      )}
                      <span className="relative">{badgeValue}</span>
                    </span>
                  )}

                  {/* Titik Indikator Berkedip saat Mode Compact Desktop */}
                  {showCompactDesktop && hasAlert && (
                    <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8C0000] opacity-80" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#8C0000]" />
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Box Waktu Realtime (Khusus Kasir saat Label Tampil) & Tombol Keluar Rata Kiri */}
        <div className="mt-6 space-y-2.5">
          {!isOwner && (!isCollapsed || mobileMenuOpen) && (
            <div className="bg-[#8C0000] rounded-xl p-3.5 text-white shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-white/80 whitespace-nowrap">Waktu Sekarang</p>
                <Clock size={13} className="text-[#FFE100]" />
              </div>
              <p className="text-lg font-extrabold tracking-wide text-[#FFE100] mt-0.5 tabular-nums whitespace-nowrap">
                {realtimeClock} WIB
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            title="Keluar Akun"
            className={`flex items-center rounded-lg bg-[#260000] text-white hover:bg-[#8C0000] hover:text-[#FFE100] font-bold text-xs transition-all duration-150 cursor-pointer shadow-2xs outline-none ${
              isCollapsed && !mobileMenuOpen
                ? 'w-12 h-10 mx-auto justify-center px-0'
                : 'h-10 w-full justify-start gap-3 px-3.5'
            }`}
          >
            <LogOut size={16} className="shrink-0 text-[#FFE100]" />
            {(!isCollapsed || mobileMenuOpen) && (
              <span className="whitespace-nowrap">Keluar Akun</span>
            )}
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* HEADER ATAS PUTIH BERSIH, STICKY DI ATAS, PEMBATAS GARIS & SHADOW HALUS */}
        <header className="hidden md:flex sticky top-0 z-30 bg-white border-b border-[#260000]/10 shadow-[0_2px_8px_rgba(38,0,0,0.05)] px-6 lg:px-8 py-4 items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src={logoMandalika}
              alt="Mandalika Motor"
              className="w-10 h-10 rounded-lg object-contain shrink-0"
            />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#260000] leading-tight">
                Mandalika Motor
              </h1>
              <p className="text-xs text-[#260000]/60">Bengkel Motor Terbaik</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F4F5F7] border border-[#260000]/12 text-[#260000] text-xs font-bold tabular-nums">
              <Clock size={14} className="text-[#8C0000]" />
              <span className="text-[#8C0000] font-extrabold">{realtimeClock} WIB</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F4F5F7] border border-[#260000]/15 text-[#260000] text-xs font-bold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8C0000] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8C0000]" />
              </span>
              <span>{isOwner ? 'Owner Aktif' : 'Kasir Aktif'}</span>
              <CheckCircle2 size={14} className="text-[#8C0000]" />
            </div>
          </div>
        </header>

        {/* Konten Halaman */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}