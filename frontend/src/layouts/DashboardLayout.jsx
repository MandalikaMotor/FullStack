import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ChevronLeft, ChevronRight, CheckCircle2, Clock } from 'lucide-react';
import { getSpareparts } from '../utils/sparepartStore';

const ANOMALY_STORAGE_KEY = 'mandalika_owner_anomalies_v2';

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
      return (
        JSON.parse(localStorage.getItem('user')) || {
          username: 'kasir_mandalika',
          name: 'Kasir Mandalika',
          role: 'kasir',
        }
      );
    } catch {
      return {
        username: 'kasir_mandalika',
        name: 'Kasir Mandalika',
        role: 'kasir',
      };
    }
  })();

  const displayName = user.username || user.name || 'Kasir Mandalika';
  const usernameInitial = displayName.trim().charAt(0).toUpperCase() || 'K';
  const isOwner = user.role === 'owner';

  useEffect(() => {
    const syncLowStock = () => {
      const items = getSpareparts();
      setLowStockCount(items.filter((i) => i.stok < i.minStok).length);
    };
    syncLowStock();
    window.addEventListener('spareparts-updated', syncLowStock);
    return () => window.removeEventListener('spareparts-updated', syncLowStock);
  }, []);

  useEffect(() => {
    const syncAnomalies = () => {
      try {
        const raw = localStorage.getItem(ANOMALY_STORAGE_KEY);
        if (!raw) {
          setUnreviewedAnomalyCount(5);
          return;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          setUnreviewedAnomalyCount(0);
          return;
        }
        setUnreviewedAnomalyCount(
          parsed.filter((item) => item.status === 'Belum Ditinjau').length
        );
      } catch {
        setUnreviewedAnomalyCount(0);
      }
    };

    syncAnomalies();
    window.addEventListener('storage', syncAnomalies);
    window.addEventListener('anomalies-updated', syncAnomalies);
    return () => {
      window.removeEventListener('storage', syncAnomalies);
      window.removeEventListener('anomalies-updated', syncAnomalies);
    };
  }, [location.pathname]);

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
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FBF8F8]">
      {/* Top Bar Khusus Mobile */}
      <header className="md:hidden flex items-center justify-between bg-[#8C0000] text-white px-4 py-3 shadow-md sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#FFE100] text-[#8C0000] font-black flex items-center justify-center text-sm">
            M
          </span>
          <span className="font-bold text-white text-sm">Mandalika Motor</span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-1 cursor-pointer">
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* SIDEBAR PUTIH DENGAN BOX AKUN MERAH GELAP & BOX MENU MERAH */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 top-12 z-20 flex' : 'hidden'
        } md:sticky md:top-0 md:h-screen md:flex ${
          isCollapsed
            ? 'md:w-[84px] md:min-w-[84px] md:max-w-[84px]'
            : 'md:w-[268px] md:min-w-[268px] md:max-w-[268px]'
        } bg-white border-r border-gray-200/80 text-white flex-col justify-between p-4 shadow-2xs transition-[width,min-width,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 overflow-y-auto overflow-x-hidden`}
      >
        <div>
          {/* Tombol Minimize Sidebar (Merah Sama Seperti Box Menu) */}
          <div className={`hidden md:flex mb-3 ${isCollapsed ? 'justify-center' : 'justify-end'}`}>
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              title={isCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
              className="p-1.5 rounded-xl bg-[#8C0000] text-[#FFE100] hover:bg-[#6E0000] transition-all duration-200 active:scale-95 cursor-pointer outline-none shadow-2xs"
            >
              {isCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
          </div>

          {/* Box Profil Akun (Merah Gelap) */}
          <div className="mb-5">
            {!isCollapsed ? (
              <div className="bg-[#4A0000] border border-[#260000] rounded-2xl p-4 text-white shadow-sm">
                <p className="text-xs font-bold text-[#FFE100] capitalize">{roleLabel}</p>
                <h2 className="text-lg font-extrabold leading-tight mt-0.5 truncate">
                  {displayName}
                </h2>
                <p className="text-[11px] font-semibold text-red-100/85 mt-3 whitespace-nowrap">
                  {todayFormatted}
                </p>
              </div>
            ) : (
              <div
                title={`${displayName} (${roleLabel})`}
                className="w-12 h-12 mx-auto rounded-2xl bg-[#4A0000] border border-[#260000] text-[#FFE100] font-black text-xl flex items-center justify-center shadow-xs transition-transform duration-200 hover:scale-105"
              >
                {usernameInitial}
              </div>
            )}
          </div>

          {/* Box-Box Menu Navigasi (Merah) */}
          <nav className="space-y-2.5">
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

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={
                    isCollapsed
                      ? hasAlert
                        ? `${item.label} (${badgeValue})`
                        : item.label
                      : ''
                  }
                  onClick={() => setMobileMenuOpen(false)}
                  className={`relative flex items-center rounded-2xl text-sm transition-all duration-200 ${
                    isCollapsed
                      ? 'w-12 h-12 mx-auto justify-center px-0'
                      : 'h-11 px-4 justify-between'
                  } ${
                    active
                      ? 'bg-[#FFE100] text-[#260000] font-extrabold shadow-sm'
                      : 'bg-[#8C0000] text-white font-semibold hover:bg-[#6E0000] shadow-2xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon size={20} className="shrink-0" />
                    {!isCollapsed && (
                      <span className="whitespace-nowrap truncate">{item.label}</span>
                    )}
                  </div>

                  {/* Badge Angka saat Sidebar Terbuka */}
                  {!isCollapsed && hasAlert && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                        useHighlightBadge
                          ? 'bg-[#FFE100] text-[#8C0000] animate-pulse'
                          : active
                            ? 'bg-[#260000] text-[#FFE100]'
                            : 'bg-[#FFE100] text-[#260000]'
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}

                  {/* Titik Indikator saat Sidebar Dikecilkan */}
                  {isCollapsed && hasAlert && (
                    <span className="absolute top-2 right-2 flex h-2.5 w-2.5">
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${
                          active ? 'bg-[#8C0000]' : 'bg-[#FFE100]'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                          active ? 'bg-[#8C0000]' : 'bg-[#FFE100]'
                        }`}
                      />
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Box Waktu Realtime (Khusus Kasir saat Sidebar Terbuka) & Box Keluar Akun Merah */}
        <div className="mt-6 space-y-3">
          {!isOwner && !isCollapsed && (
            <div className="bg-[#8C0000] rounded-2xl p-3.5 text-white shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-red-100 whitespace-nowrap">Waktu Sekarang</p>
                <Clock size={13} className="text-[#FFE100]" />
              </div>
              <p className="text-lg font-black tracking-wide text-[#FFE100] mt-0.5 tabular-nums whitespace-nowrap">
                {realtimeClock} WIB
              </p>
            </div>
          )}

          <button
            onClick={handleLogout}
            title="Keluar Akun"
            className={`flex items-center rounded-xl bg-[#8C0000] text-white hover:bg-[#FFE100] hover:text-[#260000] font-bold text-xs transition-all duration-200 cursor-pointer shadow-xs outline-none ${
              isCollapsed
                ? 'w-12 h-11 mx-auto justify-center px-0'
                : 'h-10 w-full justify-between px-4'
            }`}
          >
            {!isCollapsed && <span className="whitespace-nowrap">Keluar Akun</span>}
            <LogOut size={17} className="shrink-0" />
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Banner Top Bar Mandalika Motor */}
        <div className="px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5">
          <div className="bg-[#8C0000] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#FFE100] text-[#8C0000] font-black text-xl flex items-center justify-center shrink-0">
                M
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  Mandalika Motor
                </h1>
                <p className="text-xs text-gray-200">Bengkel Motor Terbaik</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {!isOwner && isCollapsed && (
                <div className="hidden md:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#260000]/55 text-white text-xs font-bold tabular-nums">
                  <Clock size={14} className="text-[#FFE100]" />
                  <span className="text-[#FFE100] font-extrabold">{realtimeClock} WIB</span>
                </div>
              )}

              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#16A34A] text-white text-xs font-bold shadow-xs">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>{isOwner ? 'Owner Aktif' : 'Kasir Aktif'}</span>
                <CheckCircle2 size={15} />
              </div>
            </div>
          </div>
        </div>

        {/* Konten Halaman */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}