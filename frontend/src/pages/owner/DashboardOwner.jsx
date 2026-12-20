import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  AreaChart,
  Area,
  PieChart,
  Pie,
  ReferenceDot,
} from 'recharts';
import {
  ArrowRight,
  AlertTriangle,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { getSpareparts } from '../../utils/sparepartStore';
import { formatRupiah } from '../../utils/formatRupiah';
import api from '../../services/api';
import DashboardKasir from '../kasir/DashboardKasir';

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const CURRENT_YEAR = new Date().getFullYear();
const AVAILABLE_YEARS = [
  String(CURRENT_YEAR),
  String(CURRENT_YEAR - 1),
  String(CURRENT_YEAR - 2),
];

function createEmptyPeriodData(periodeLabel) {
  return {
    periodeLabel,
    totalPendapatan: 0,
    totalPendapatanShort: formatRupiah(0),
    deltaPendapatan: 'Belum ada data pembanding',
    jumlahTransaksi: '0 Nota',
    deltaTransaksi: '0 nota',
    rataNilaiNota: formatRupiah(0),
    deltaRata: '-',
    trenPendapatan: [],
    peakLabel: 'Belum ada data',
    peakPoint: null,
    metodeDonut: [],
    topSpareparts: [],
    kategoriPendapatan: [],
    jamRamai: [],
    peakJamLabel: 'Belum ada data',
  };
}

function formatMonthIndo(ym) {
  if (!ym) return '-';
  const [yr, mo] = ym.split('-');
  const idx = Number(mo) - 1;
  return `${MONTHS_FULL_ID[idx] || mo} ${yr}`;
}

function formatDateIndo(iso) {
  if (!iso) return '-';
  const [yr, mo, dy] = iso.split('-');
  const idx = Number(mo) - 1;
  return `${Number(dy)} ${MONTHS_ID[idx] || mo} ${yr}`;
}

function useOutsideClose(ref, onClose) {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onClose]);
}

/* 1. Custom Dropdown Tahun (selaras tema Mandalika Motor) */
function YearDropdown({ value, onChange, prefix = '' }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  useOutsideClose(boxRef, () => setOpen(false));

  return (
    <div ref={boxRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-lg bg-white border border-[#260000]/15 hover:border-[#8C0000] text-xs font-extrabold text-[#260000] shadow-2xs transition cursor-pointer outline-none"
      >
        <span>{prefix ? `${prefix} ${value}` : value}</span>
        <ChevronDown
          size={14}
          className={`text-[#8C0000] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-36 bg-white rounded-xl border border-[#260000]/15 shadow-lg p-1.5 z-40">
          {AVAILABLE_YEARS.map((yr) => {
            const active = yr === value;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  onChange(yr);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer flex items-center justify-between ${
                  active
                    ? 'bg-[#260000] text-[#FFE100]'
                    : 'text-[#260000] hover:bg-[#F4F5F7]'
                }`}
              >
                <span>{prefix ? `${prefix} ${yr}` : yr}</span>
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FFE100]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* 2. Custom Dropdown Bulan */
function MonthPickerDropdown({ value, onChange }) {
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [open, setOpen] = useState(false);
  const [selYear, selMonth] = (value || currentYm).split('-');
  const [viewYear, setViewYear] = useState(selYear || String(CURRENT_YEAR));
  const boxRef = useRef(null);

  useOutsideClose(boxRef, () => setOpen(false));

  useEffect(() => {
    if (selYear) setViewYear(selYear);
  }, [selYear]);

  const handleSelectMonth = (monthIdx) => {
    const mm = String(monthIdx + 1).padStart(2, '0');
    onChange(`${viewYear}-${mm}`);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-lg bg-white border text-xs font-extrabold text-[#260000] shadow-2xs transition cursor-pointer outline-none ${
          open ? 'border-[#8C0000] ring-2 ring-[#FFE100]/60' : 'border-[#260000]/15 hover:border-[#8C0000]'
        }`}
      >
        <span>{formatMonthIndo(value)}</span>
        <Calendar size={14} className="text-[#8C0000]" />
      </button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-64 bg-white rounded-xl border border-[#260000]/15 shadow-lg p-3 z-40">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#F4F5F7] mb-2.5">
            <button
              type="button"
              onClick={() => setViewYear((y) => String(Math.max(CURRENT_YEAR - 2, Number(y) - 1)))}
              disabled={Number(viewYear) <= CURRENT_YEAR - 2}
              className="p-1 rounded-md text-[#260000] hover:bg-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-extrabold text-[#260000] tabular-nums">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => String(Math.min(CURRENT_YEAR, Number(y) + 1)))}
              disabled={Number(viewYear) >= CURRENT_YEAR}
              className="p-1 rounded-md text-[#260000] hover:bg-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {MONTHS_ID.map((mName, idx) => {
              const mm = String(idx + 1).padStart(2, '0');
              const isSelected = viewYear === selYear && mm === selMonth;
              const isCurrentMonth = `${viewYear}-${mm}` === currentYm;

              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#8C0000] text-[#FFE100] shadow-2xs'
                      : isCurrentMonth
                      ? 'border border-[#260000]/30 text-[#260000] hover:bg-[#F4F5F7]'
                      : 'text-[#260000] hover:bg-[#F4F5F7]'
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-[#260000]/10 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                onChange(`${CURRENT_YEAR}-01`);
                setOpen(false);
              }}
              className="text-[#260000]/65 hover:text-[#8C0000] cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(currentYm);
                setOpen(false);
              }}
              className="text-[#8C0000] hover:underline cursor-pointer"
            >
              Bulan ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* 3. Custom Dropdown Tanggal (selaras tema Mandalika Motor) */
function DatePickerDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => {
    const now = new Date();
    const [y, m, d] = (value || '').split('-').map(Number);
    return {
      year: y || now.getFullYear(),
      month: (m || now.getMonth() + 1) - 1,
      day: d || now.getDate(),
    };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const boxRef = useRef(null);

  useOutsideClose(boxRef, () => setOpen(false));

  useEffect(() => {
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [parsed.year, parsed.month]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePickDay = (dayNum) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(dayNum).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  const todayObj = new Date();
  const todayIso = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;
  const monthStartIso = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-01`;

  return (
    <div ref={boxRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-lg bg-white border text-xs font-extrabold text-[#260000] shadow-2xs transition cursor-pointer outline-none ${
          open ? 'border-[#8C0000] ring-2 ring-[#FFE100]/60' : 'border-[#260000]/15 hover:border-[#8C0000]'
        }`}
      >
        <span>{formatDateIndo(value)}</span>
        <Calendar size={14} className="text-[#8C0000]" />
      </button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-68 bg-white rounded-xl border border-[#260000]/15 shadow-lg p-3 z-40">
          <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#F4F5F7] mb-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 rounded-md text-[#260000] hover:bg-white cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-extrabold text-[#260000]">
              {MONTHS_FULL_ID[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 rounded-md text-[#260000] hover:bg-white cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#260000]/55 mb-1">
            {DAYS_SHORT_ID.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <span key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const isSelected =
                parsed.year === viewYear &&
                parsed.month === viewMonth &&
                parsed.day === dayNum;

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handlePickDay(dayNum)}
                  className={`py-1.5 rounded-lg text-xs font-extrabold tabular-nums transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#8C0000] text-[#FFE100]'
                      : 'text-[#260000] hover:bg-[#F4F5F7]'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#260000]/10 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                onChange(monthStartIso);
                setOpen(false);
              }}
              className="text-[#260000]/65 hover:text-[#8C0000] cursor-pointer"
            >
              Awal Bulan
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="text-[#8C0000] hover:underline cursor-pointer"
            >
              Hari ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function JutaTooltip({ active, payload, label, suffix = ' jt' }) {
  if (!active || !payload || !payload.length) return null;
  const val = Number(payload[0].value) || 0;

  return (
    <div className="px-3 py-1.5 rounded-lg bg-[#260000] text-[#FFE100] font-extrabold text-xs shadow-lg border border-[#8C0000]/50 whitespace-nowrap tabular-nums">
      {label ? `${label}: ` : ''}
      {val}
      {suffix}
    </div>
  );
}

export default function DashboardOwner() {
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { role: 'owner' };
    } catch {
      return { role: 'owner' };
    }
  })();

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const monthStartIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [period, setPeriod] = useState('Bulan'); // 'Hari' | 'Minggu' | 'Bulan' | 'Tahun' | 'Rentang'
  const [selectedYear, setSelectedYear] = useState(String(CURRENT_YEAR));

  const [rangeScope, setRangeScope] = useState('Bulan'); // 'Tanggal' | 'Bulan' | 'Tahun'
  const [rangeDateFrom, setRangeDateFrom] = useState(monthStartIso);
  const [rangeDateTo, setRangeDateTo] = useState(todayIso);
  const [rangeMonthFrom, setRangeMonthFrom] = useState(`${CURRENT_YEAR}-01`);
  const [rangeMonthTo, setRangeMonthTo] = useState(currentYm);
  const [rangeYearFrom, setRangeYearFrom] = useState(String(CURRENT_YEAR - 2));
  const [rangeYearTo, setRangeYearTo] = useState(String(CURRENT_YEAR));

  const [activeCard, setActiveCard] = useState('pendapatan');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [lowStockItems, setLowStockItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const recentTransactions = useMemo(() => [...transactions]
    .sort((a, b) => new Date(b.isoDate || b.tanggalIso) - new Date(a.isoDate || a.tanggalIso))
    .slice(0, 10)
    .map((trx) => ({
      nota: trx.id || trx.fullId || '-',
      waktu: trx.waktu || '-',
      kasir: trx.kasir || '-',
      metode: trx.metode || '-',
      pelanggan: trx.pelanggan || 'Pelanggan Umum',
      total: Number(trx.total) || 0,
      status: trx.status || '-',
    })), [transactions]);

  const loadLowStock = () => {
    const all = getSpareparts() || [];
    setLowStockItems(
      all.filter(
        (item) => (Number(item.stok) || 0) <= Math.max(1, Number(item.minStok) || 1)
      )
    );
  };

  useEffect(() => {
    loadLowStock();
    window.addEventListener('spareparts-updated', loadLowStock);
    return () => window.removeEventListener('spareparts-updated', loadLowStock);
  }, []);


  useEffect(() => {
    let active = true;

    const loadTransactions = async () => {
      try {
        const response = await api.get('/transactions');
        const rows = Array.isArray(response.data)
          ? response.data
          : response.data?.data;

        if (!active || !Array.isArray(rows)) return;

        setTransactions(rows);
      } catch (error) {
        console.error('Gagal memuat transaksi dashboard owner:', error);
      }
    };

    loadTransactions();
    window.addEventListener('transactions-updated', loadTransactions);
    const interval = window.setInterval(loadTransactions, 15000);

    return () => {
      active = false;
      window.removeEventListener('transactions-updated', loadTransactions);
      window.clearInterval(interval);
    };
  }, []);
  const currentPeriod = useMemo(() => {
    const parseDate = (trx) => {
      const value = trx.isoDate || trx.tanggalIso;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    };

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const weekStart = new Date(startOfToday);
    weekStart.setDate(weekStart.getDate() - 6);

    let label = '';
    let filtered = transactions.filter((trx) => {
      const date = parseDate(trx);
      if (!date) return false;

      if (period === 'Hari') return date >= startOfToday && date <= today;

      if (period === 'Minggu') return date >= weekStart && date <= today;

      if (period === 'Bulan') {
        return date.getFullYear() === today.getFullYear() &&
          date.getMonth() === today.getMonth();
      }

      if (period === 'Tahun') {
        return date.getFullYear() === Number(selectedYear);
      }

      if (rangeScope === 'Tanggal') {
        const from = new Date(`${rangeDateFrom}T00:00:00`);
        const to = new Date(`${rangeDateTo}T23:59:59.999`);
        return date >= from && date <= to;
      }

      if (rangeScope === 'Bulan') {
        const [fromYear, fromMonth] = rangeMonthFrom.split('-').map(Number);
        const [toYear, toMonth] = rangeMonthTo.split('-').map(Number);
        const from = new Date(fromYear, fromMonth - 1, 1);
        const to = new Date(toYear, toMonth, 0, 23, 59, 59, 999);
        return date >= from && date <= to;
      }

      return date.getFullYear() >= Number(rangeYearFrom) &&
        date.getFullYear() <= Number(rangeYearTo);
    });

    if (period === 'Hari') label = `Hari Ini · ${formatDateIndo(todayIso)}`;
    else if (period === 'Minggu') label = '7 Hari Terakhir';
    else if (period === 'Bulan') label = `Periode: ${formatMonthIndo(currentYm)}`;
    else if (period === 'Tahun') label = `Periode: Tahun ${selectedYear}`;
    else if (rangeScope === 'Tanggal') {
      label = `Rentang Tanggal: ${formatDateIndo(rangeDateFrom)} s/d ${formatDateIndo(rangeDateTo)}`;
    } else if (rangeScope === 'Bulan') {
      label = `Rentang Bulan: ${formatMonthIndo(rangeMonthFrom)} s/d ${formatMonthIndo(rangeMonthTo)}`;
    } else {
      label = `Rentang Tahun: ${rangeYearFrom} s/d ${rangeYearTo}`;
    }

    const paid = filtered.filter((trx) => trx.status === 'Lunas');
    const total = paid.reduce((sum, trx) => sum + (Number(trx.total) || 0), 0);
    const count = filtered.length;
    const average = paid.length ? total / paid.length : 0;

    const methods = [
      { nama: 'QRIS', fill: '#8C0000' },
      { nama: 'Tunai', fill: '#FFE100' },
      { nama: 'Virtual Account', fill: '#260000' },
    ];

    const methodTotals = methods.map((method) => ({
      ...method,
      nominal: paid
        .filter((trx) => trx.metode === method.nama)
        .reduce((sum, trx) => sum + (Number(trx.total) || 0), 0),
    })).filter((method) => method.nominal > 0);

    const methodDonut = methodTotals.map((method) => ({
      ...method,
      persen: total ? Math.round((method.nominal / total) * 100) : 0,
    }));

    const sparepartTotals = {};
    const busyHours = {};
    const trendTotals = {};

    paid.forEach((trx) => {
      const date = parseDate(trx);
      if (!date) return;

      const hour = `${String(date.getHours()).padStart(2, '0')}:00`;
      busyHours[hour] = (busyHours[hour] || 0) + 1;

      let trendKey;
      let trendLabel;

      if (period === 'Tahun' || (period === 'Rentang' && rangeScope === 'Tahun')) {
        trendKey = `${date.getFullYear()}-${date.getMonth()}`;
        trendLabel = MONTHS_ID[date.getMonth()];
      } else if (period === 'Bulan' || (period === 'Rentang' && rangeScope === 'Bulan')) {
        trendKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        trendLabel = String(date.getDate());
      } else {
        trendKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        trendLabel = `${date.getDate()} ${MONTHS_ID[date.getMonth()]}`;
      }

      if (!trendTotals[trendKey]) {
        trendTotals[trendKey] = { label: trendLabel, nilai: 0 };
      }
      trendTotals[trendKey].nilai += Number(trx.total) || 0;

      (Array.isArray(trx.items) ? trx.items : []).forEach((item) => {
        const name = item.deskripsi || item.nama || 'Barang';
        const qty = Number(item.qty) || 0;
        sparepartTotals[name] = (sparepartTotals[name] || 0) + qty;
      });
    });

    const trend = Object.values(trendTotals).map((item) => ({
      ...item,
      nilai: Number((item.nilai / 1000000).toFixed(3)),
    }));

    const peak = trend.reduce(
      (best, item) => item.nilai > (best?.nilai ?? -1) ? item : best,
      null
    );

    const busy = Object.entries(busyHours)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([jam, jumlah]) => ({ jam, jumlah, isPeak: false }));

    const peakBusy = busy.reduce(
      (best, item) => item.jumlah > (best?.jumlah ?? 0) ? item : best,
      null
    );

    if (peakBusy) peakBusy.isPeak = true;

    const topSpareparts = Object.entries(sparepartTotals)
      .map(([nama, terjual]) => ({ nama, terjual }))
      .sort((a, b) => b.terjual - a.terjual)
      .slice(0, 5);

    return {
      periodeLabel: label,
      totalPendapatan: total,
      totalPendapatanShort: formatRupiah(total),
      deltaPendapatan: 'Total transaksi lunas',
      jumlahTransaksi: `${count} Nota`,
      deltaTransaksi: `${paid.length} nota lunas`,
      rataNilaiNota: formatRupiah(average),
      deltaRata: '-',
      trenPendapatan: trend,
      peakLabel: peak ? `Puncak ${peak.label}` : 'Belum ada data',
      peakPoint: peak,
      metodeDonut: methodDonut,
      topSpareparts,
      kategoriPendapatan: [],
      jamRamai: busy,
      peakJamLabel: peakBusy ? `Puncak ${peakBusy.jam}` : 'Belum ada data',
    };
  }, [
    transactions,
    period,
    selectedYear,
    rangeScope,
    rangeDateFrom,
    rangeDateTo,
    rangeMonthFrom,
    rangeMonthTo,
    rangeYearFrom,
    rangeYearTo,
    todayIso,
    currentYm,
  ]);
  if (currentUser.role !== 'owner') {
    return <DashboardKasir />;
  }

  const hasLowStock = lowStockItems.length > 0;
  const lowStockCount = lowStockItems.length;
  const totalNominalMetode = currentPeriod.metodeDonut.reduce(
    (s, m) => s + m.nominal,
    0
  );
  const maxSparepartSold = Math.max(
    1,
    ...currentPeriod.topSpareparts.map((s) => s.terjual)
  );
  const numericTrxCount =
    Number(String(currentPeriod.jumlahTransaksi || '0').replace(/[^0-9]/g, '')) || 0;

  const displayLowStockRows = lowStockItems.map((item) => ({
    nama: item.nama,
    kategori: item.kategori || 'Suku Cadang',
    stok: item.stok,
    minStok: item.minStok,
  }));

  const kpiCards = [
    {
      id: 'pendapatan',
      title:
        period === 'Hari'
          ? 'Pendapatan Hari Ini'
          : period === 'Tahun'
          ? `Pendapatan Tahun ${selectedYear}`
          : 'Total Pendapatan',
      value:
        period === 'Hari'
          ? formatRupiah(currentPeriod.totalPendapatan)
          : currentPeriod.totalPendapatanShort,
      subtitle: currentPeriod.deltaPendapatan,
      isAlert: false,
    },
    {
      id: 'transaksi',
      title: 'Total Transaksi',
      value: currentPeriod.jumlahTransaksi,
      subtitle: `${currentPeriod.deltaTransaksi} Â· Rata-rata ${currentPeriod.rataNilaiNota}`,
      isAlert: false,
    },
    {
      id: 'stok',
      title: 'Stok Menipis',
      value: `${lowStockCount} item`,
      subtitle: hasLowStock ? 'Perlu segera restok!' : 'Semua stok gudang aman',
      isAlert: hasLowStock,
    },
  ];

  const displayedTransactions = recentTransactions.filter((t) => {
    if (methodFilter === 'Semua') return true;
    if (methodFilter === 'VA') return t.metode === 'Virtual Account' || t.metode === 'Transfer' || (t.metode || '').startsWith('VA');
    return t.metode === methodFilter;
  });

  const handleSelectCard = (cardId) => {
    setActiveCard(cardId);
    if (cardId === 'transaksi') {
      setMethodFilter('Semua');
      document
        .getElementById('section-transaksi-terbaru')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (cardId === 'stok') {
      document
        .getElementById('section-stok-menipis')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER HALAMAN + FILTER PERIODE */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#260000]">Main Dashboard</h2>
          <p className="text-xs text-[#260000]/65 mt-0.5">
            {currentPeriod.periodeLabel} Â· Klik kartu di bawah untuk memfokuskan bagian terkait
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="inline-flex items-center p-1 rounded-lg bg-white border border-[#260000]/15 shadow-2xs">
            {['Hari', 'Minggu', 'Bulan', 'Tahun', 'Rentang'].map((p) => {
              const active = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer outline-none ${
                    active
                      ? 'bg-[#260000] text-[#FFE100]'
                      : 'text-[#260000] hover:bg-[#F4F5F7]'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {period === 'Tahun' && (
            <YearDropdown
              value={selectedYear}
              onChange={setSelectedYear}
              prefix="Tahun"
            />
          )}
        </div>
      </div>

      {/* KONTROL RENTANG: CUSTOM DROPDOWN SELARAS TEMA */}
      {period === 'Rentang' && (
        <div className="bg-white p-4 rounded-xl border border-[#260000]/15 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#260000] mr-1">
              <CalendarRange size={14} className="text-[#8C0000]" />
              <span>Rentang berdasarkan:</span>
            </span>
            {['Tanggal', 'Bulan', 'Tahun'].map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setRangeScope(sc)}
                className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer outline-none ${
                  rangeScope === sc
                    ? 'bg-[#8C0000] text-[#FFE100]'
                    : 'bg-[#F4F5F7] text-[#260000] hover:bg-[#FFE100]/30'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>

          {rangeScope === 'Tanggal' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#260000]/65">Dari</span>
              <DatePickerDropdown value={rangeDateFrom} onChange={setRangeDateFrom} />
              <span className="font-semibold text-[#260000]/65">Sampai</span>
              <DatePickerDropdown value={rangeDateTo} onChange={setRangeDateTo} />
            </div>
          )}

          {rangeScope === 'Bulan' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#260000]/65">Dari Bulan</span>
              <MonthPickerDropdown value={rangeMonthFrom} onChange={setRangeMonthFrom} />
              <span className="font-semibold text-[#260000]/65">Sampai Bulan</span>
              <MonthPickerDropdown value={rangeMonthTo} onChange={setRangeMonthTo} />
            </div>
          )}

          {rangeScope === 'Tahun' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#260000]/65">Dari Tahun</span>
              <YearDropdown value={rangeYearFrom} onChange={setRangeYearFrom} />
              <span className="font-semibold text-[#260000]/65">Sampai Tahun</span>
              <YearDropdown value={rangeYearTo} onChange={setRangeYearTo} />
            </div>
          )}
        </div>
      )}

      {/* BARIS 1: 3 KARTU KPI INTERAKTIF */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const isSelected = activeCard === card.id;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleSelectCard(card.id)}
              className={`relative text-left p-5 rounded-xl transition-all duration-150 cursor-pointer border outline-none ${
                isSelected
                  ? 'bg-[#8C0000] text-white border-[#8C0000] shadow-xs'
                  : card.isAlert
                  ? 'bg-[#FFE100]/20 text-[#260000] border-[#8C0000]/45 hover:border-[#8C0000]'
                  : 'bg-white text-[#260000] border-[#260000]/12 shadow-2xs hover:border-[#8C0000]/45'
              }`}
            >
              {card.isAlert && (
                <span className="absolute top-4 right-4 flex h-3 w-3">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${
                      isSelected ? 'bg-[#FFE100]' : 'bg-[#8C0000]'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-3 w-3 ${
                      isSelected ? 'bg-[#FFE100]' : 'bg-[#8C0000]'
                    }`}
                  />
                </span>
              )}

              <p
                className={`text-xs font-bold ${
                  isSelected
                    ? 'text-white/85'
                    : card.isAlert
                    ? 'text-[#8C0000]'
                    : 'text-[#260000]/65'
                }`}
              >
                {card.title}
              </p>

              <p
                className={`text-2xl font-extrabold mt-2 tabular-nums ${
                  isSelected
                    ? 'text-[#FFE100]'
                    : card.isAlert
                    ? 'text-[#8C0000]'
                    : 'text-[#260000]'
                }`}
              >
                {card.value}
              </p>

              <p
                className={`text-[11px] mt-1 font-bold ${
                  card.isAlert ? 'animate-pulse' : ''
                } ${
                  isSelected
                    ? 'text-[#FFE100]'
                    : card.isAlert
                    ? 'text-[#8C0000]'
                    : 'text-[#260000]/65'
                }`}
              >
                {card.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* BARIS 2: TREN PENDAPATAN & METODE PEMBAYARAN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          className={`lg:col-span-8 bg-white rounded-xl border shadow-2xs overflow-hidden transition ${
            activeCard === 'pendapatan'
              ? 'border-[#8C0000]/40'
              : 'border-[#260000]/12'
          }`}
        >
          <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[#260000] text-sm">Tren Pendapatan</h3>
              <p className="text-[11px] text-[#260000]/60">dalam juta rupiah</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#260000] text-[#FFE100] text-[11px] font-extrabold tabular-nums">
              {currentPeriod.peakLabel}
            </span>
          </div>

          <div className="p-5 h-64 w-full">
            {currentPeriod.trenPendapatan.length === 0 ? (
              <div className="h-full rounded-lg bg-[#F4F5F7] border border-dashed border-[#260000]/15 flex items-center justify-center text-xs font-semibold text-[#260000]/55">
                Belum ada data tren pendapatan untuk periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={currentPeriod.trenPendapatan}
                  margin={{ top: 14, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="mandalikaTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8C0000" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#8C0000" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ececec" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<JutaTooltip suffix=" jt" />} />
                  <Area
                    type="monotone"
                    dataKey="nilai"
                    stroke="#8C0000"
                    strokeWidth={2.5}
                    fill="url(#mandalikaTrendFill)"
                  />
                  {currentPeriod.peakPoint && (
                    <ReferenceDot
                      x={currentPeriod.peakPoint.label}
                      y={currentPeriod.peakPoint.nilai}
                      r={5}
                      fill="#FFE100"
                      stroke="#260000"
                      strokeWidth={2}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div
          className={`lg:col-span-4 bg-white rounded-xl border shadow-2xs flex flex-col justify-between overflow-hidden transition ${
            activeCard === 'transaksi'
              ? 'border-[#8C0000]/50 ring-2 ring-[#FFE100]/60'
              : 'border-[#260000]/12'
          }`}
        >
          <div className="px-5 py-3.5 border-b border-[#260000]/10">
            <h3 className="font-bold text-[#260000] text-sm">Metode Pembayaran</h3>
            <p className="text-[11px] text-[#260000]/60">proporsi nilai transaksi</p>
          </div>

          <div className="p-5 flex items-center justify-between gap-3 flex-1">
            {currentPeriod.metodeDonut.length === 0 ? (
              <div className="w-full py-10 text-center text-xs font-semibold text-[#260000]/55">
                Belum ada data metode pembayaran.
              </div>
            ) : (
              <>
                <div className="relative w-36 h-36 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={currentPeriod.metodeDonut}
                        dataKey="persen"
                        nameKey="nama"
                        innerRadius={42}
                        outerRadius={62}
                        stroke="none"
                        paddingAngle={1}
                      >
                        {currentPeriod.metodeDonut.map((entry) => (
                          <Cell key={entry.nama} fill={entry.fill} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-extrabold text-[#260000] leading-none tabular-nums">
                      {numericTrxCount.toLocaleString('id-ID')}
                    </span>
                    <span className="text-[10px] text-[#260000]/60 mt-1">transaksi</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 text-xs">
                  {currentPeriod.metodeDonut.map((m) => (
                    <div key={m.nama} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: m.fill }}
                          className="w-2.5 h-2.5 rounded-xs shrink-0 border border-[#260000]/15"
                        />
                        <span className="font-semibold text-[#260000] truncate">{m.nama}</span>
                      </div>
                      <span className="font-extrabold text-[#260000] tabular-nums">{m.persen}%</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="px-5 py-2.5 bg-[#F4F5F7] border-t border-[#260000]/10 flex items-center justify-between text-[11px]">
            <span className="text-[#260000]/65 font-semibold">Total Nominal</span>
            <span className="font-extrabold text-[#8C0000] tabular-nums">
              {formatRupiah(totalNominalMetode)}
            </span>
          </div>
        </div>
      </div>

      {/* BARIS 3: SUKU CADANG TERLARIS & PENDAPATAN PER KATEGORI */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#260000]/10">
            <h3 className="font-bold text-[#260000] text-sm">Suku Cadang Terlaris</h3>
            <p className="text-[11px] text-[#260000]/60">jumlah unit terjual</p>
          </div>

          <div className="p-5 space-y-4">
            {currentPeriod.topSpareparts.length === 0 ? (
              <div className="py-12 text-center text-xs font-semibold text-[#260000]/55">
                Belum ada data penjualan suku cadang.
              </div>
            ) : (
              currentPeriod.topSpareparts.map((sp, idx) => {
                const pct = Math.max(12, Math.round((sp.terjual / maxSparepartSold) * 100));
                const barColor =
                  idx === 0
                    ? 'bg-[#8C0000]'
                    : idx < 3
                    ? 'bg-[#8C0000]/80'
                    : 'bg-[#4A0000]/55';

                return (
                  <div key={sp.nama} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-[#260000] truncate">{sp.nama}</span>
                      <span className="font-extrabold text-[#260000] tabular-nums shrink-0">
                        {sp.terjual}
                      </span>
                    </div>
                    <div className="w-full h-3.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${barColor} transition-all duration-300`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#260000]/10">
            <h3 className="font-bold text-[#260000] text-sm">Pendapatan per Kategori</h3>
            <p className="text-[11px] text-[#260000]/60">dalam juta rupiah</p>
          </div>

          <div className="p-5 h-64 w-full">
            {currentPeriod.kategoriPendapatan.length === 0 ? (
              <div className="h-full rounded-lg bg-[#F4F5F7] border border-dashed border-[#260000]/15 flex items-center justify-center text-xs font-semibold text-[#260000]/55">
                Belum ada data pendapatan per kategori.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={currentPeriod.kategoriPendapatan}
                  margin={{ top: 18, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ececec" />
                  <XAxis
                    dataKey="kategori"
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<JutaTooltip suffix=" jt" />}
                    cursor={{ fill: '#8C0000', fillOpacity: 0.05, radius: 6 }}
                  />
                  <Bar dataKey="nilai" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {currentPeriod.kategoriPendapatan.map((item) => (
                      <Cell key={item.kategori} fill={item.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* BARIS 4: JAM RAMAI & STOK MENIPIS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-[#260000] text-sm">Jam Ramai</h3>
              <p className="text-[11px] text-[#260000]/60">jumlah transaksi per jam</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#260000] text-[#FFE100] text-[11px] font-extrabold tabular-nums">
              {currentPeriod.peakJamLabel}
            </span>
          </div>

          <div className="p-5 h-60 w-full">
            {currentPeriod.jamRamai.length === 0 ? (
              <div className="h-full rounded-lg bg-[#F4F5F7] border border-dashed border-[#260000]/15 flex items-center justify-center text-xs font-semibold text-[#260000]/55">
                Belum ada data jam ramai transaksi.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={currentPeriod.jamRamai}
                  margin={{ top: 14, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ececec" />
                  <XAxis
                    dataKey="jam"
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#260000' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<JutaTooltip suffix=" nota" />}
                    cursor={{ fill: '#8C0000', fillOpacity: 0.05, radius: 6 }}
                  />
                  <Bar dataKey="jumlah" radius={[6, 6, 0, 0]} maxBarSize={42}>
                    {currentPeriod.jamRamai.map((row) => (
                      <Cell
                        key={row.jam}
                        fill={row.isPeak ? '#FFE100' : '#8C0000'}
                        stroke="none"
                        strokeWidth={0}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div
          id="section-stok-menipis"
          className={`lg:col-span-4 bg-white rounded-xl border shadow-2xs overflow-hidden flex flex-col justify-between transition ${
            activeCard === 'stok'
              ? 'border-[#8C0000] ring-2 ring-[#FFE100]'
              : 'border-[#260000]/12'
          }`}
        >
          <div>
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-[#260000] text-sm">Stok Menipis</h3>
                  {hasLowStock && (
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8C0000] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#8C0000]" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#260000]/60">di bawah batas minimum</p>
              </div>
              <Link
                to="/stok"
                className="text-[11px] font-bold text-[#8C0000] hover:underline inline-flex items-center gap-0.5"
              >
                <span>Restok</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            <div className="p-5 space-y-3.5">
              {displayLowStockRows.length === 0 ? (
                <div className="py-8 text-center text-xs font-semibold text-[#260000]/55">
                  Belum ada stok suku cadang yang menipis.
                </div>
              ) : (
                displayLowStockRows.slice(0, 5).map((item) => {
                  const ratioPct = Math.min(
                    100,
                    Math.max(12, Math.round((item.stok / Math.max(1, item.minStok)) * 100))
                  );
                  return (
                    <div key={item.nama} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-[#260000] truncate">{item.nama}</span>
                        <span className="font-extrabold text-[#8C0000] tabular-nums shrink-0 animate-pulse">
                          {item.stok}/{item.minStok}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          style={{ width: `${ratioPct}%` }}
                          className="h-full bg-[#8C0000] rounded-full"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {activeCard === 'stok' && (
            <div className="px-5 py-3 bg-[#FFE100]/20 border-t border-[#8C0000]/25 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8C0000]">
                <AlertTriangle size={14} className="shrink-0" />
                <span>Prioritas restok gudang</span>
              </span>
              <Link
                to="/stok"
                className="px-2.5 py-1 rounded-md bg-[#8C0000] text-[#FFE100] text-[11px] font-extrabold"
              >
                Kelola Stok
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* BARIS 5: TRANSAKSI TERBARU + FILTER METODE */}
      <div
        id="section-transaksi-terbaru"
        className={`bg-white rounded-xl border shadow-2xs overflow-hidden transition ${
          activeCard === 'transaksi'
            ? 'border-[#8C0000] ring-2 ring-[#FFE100]'
            : 'border-[#260000]/12'
        }`}
      >
        <div className="px-5 py-3.5 border-b border-[#260000]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div>
              <h3 className="font-bold text-[#260000] text-sm">Transaksi Terbaru</h3>
              <p className="text-[11px] text-[#260000]/60">
                Ringkasan nota masuk terbaru di bengkel
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Semua', 'QRIS', 'Tunai', 'VA'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    methodFilter === m
                      ? 'bg-[#260000] text-[#FFE100]'
                      : 'bg-[#F4F5F7] text-[#260000] hover:bg-[#FFE100]/30'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/riwayat"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#8C0000] hover:underline"
          >
            Lihat semua <ArrowRight size={14} />
          </Link>
        </div>

        {displayedTransactions.length === 0 ? (
          <div className="p-8 text-center text-xs font-semibold text-[#260000]/55">
            Belum ada transaksi tercatat.
          </div>
        ) : (
          <>
            {/* Tampilan Kartu Ringkas di Mobile (< md) */}
            <div className="md:hidden p-4 space-y-2.5">
              {displayedTransactions.map((trx) => (
                <div
                  key={trx.nota}
                  className="rounded-xl border border-[#260000]/10 p-3 space-y-2 bg-[#FBF8F8]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#8C0000] break-all">
                      {trx.nota}
                    </span>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                        trx.status === 'Menunggu'
                          ? 'bg-[#FFE100] text-[#8C0000] animate-pulse'
                          : 'bg-[#FFE100]/35 text-[#260000]'
                      }`}
                    >
                      {trx.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#260000]/75 gap-2">
                    <span className="font-semibold text-[#260000]">{trx.kasir}</span>
                    <span>{trx.metode}</span>
                    <span className="tabular-nums">{trx.waktu}</span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[#260000]/10">
                    <span className="text-[11px] text-[#260000]/65 truncate">
                      {trx.pelanggan}
                    </span>
                    <span className="text-sm font-extrabold text-[#260000] tabular-nums shrink-0">
                      {formatRupiah(trx.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Tampilan Tabel di Tablet & Desktop (>= md) */}
            <div className="hidden md:block p-5 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="text-[11px] font-bold uppercase border-b border-[#260000]/10">
                    <th className="py-2.5 pr-2">No Nota</th>
                    <th className="py-2.5 px-2">Waktu</th>
                    <th className="py-2.5 px-2">Kasir</th>
                    <th className="py-2.5 px-2">Metode</th>
                    <th className="py-2.5 px-2">Total</th>
                    <th className="py-2.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#260000]/10">
                  {displayedTransactions.map((trx) => (
                    <tr key={trx.nota}>
                      <td className="py-3 pr-2 font-bold text-[#8C0000] whitespace-nowrap">
                        {trx.nota}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#260000]/70 whitespace-nowrap tabular-nums">
                        {trx.waktu}
                      </td>
                      <td className="py-3 px-2 font-semibold text-[#260000] whitespace-nowrap">
                        {trx.kasir}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#260000]/75">{trx.metode}</td>
                      <td className="py-3 px-2 font-extrabold text-[#260000] whitespace-nowrap tabular-nums">
                        {formatRupiah(trx.total)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                            trx.status === 'Menunggu'
                              ? 'bg-[#FFE100] text-[#8C0000] animate-pulse'
                              : 'bg-[#FFE100]/35 text-[#260000]'
                          }`}
                        >
                          {trx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


