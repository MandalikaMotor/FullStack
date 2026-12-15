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

const AVAILABLE_YEARS = ['2026', '2025', '2024'];

const PERIOD_DATA = {
  Hari: {
    periodeLabel: 'Hari Ini · 15 Desember 2026',
    totalPendapatan: 4875000,
    totalPendapatanShort: 'Rp 4,88 jt',
    deltaPendapatan: '+12% dari kemarin',
    jumlahTransaksi: '23 Nota',
    deltaTransaksi: '+3 nota',
    rataNilaiNota: formatRupiah(Math.round(4875000 / 23)),
    deltaRata: '+4,1%',
    trenPendapatan: [
      { label: '08', nilai: 0.35 },
      { label: '09', nilai: 0.55 },
      { label: '10', nilai: 0.82 },
      { label: '11', nilai: 1.1 },
      { label: '12', nilai: 0.45 },
      { label: '13', nilai: 0.7 },
      { label: '14', nilai: 0.95 },
      { label: '15', nilai: 0.4 },
    ],
    peakLabel: 'Puncak 11.00 · Rp 1,10 jt',
    peakPoint: { label: '11', nilai: 1.1 },
    metodeDonut: [
      { nama: 'Tunai', persen: 36, nominal: 1755000, fill: '#8C0000' },
      { nama: 'QRIS', persen: 34, nominal: 1657500, fill: '#FFE100' },
      { nama: 'Transfer', persen: 30, nominal: 1462500, fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 14 },
      { nama: 'Kampas rem depan', terjual: 11 },
      { nama: 'Busi iridium', terjual: 8 },
      { nama: 'Filter udara', terjual: 6 },
      { nama: 'Rantai & gir set', terjual: 4 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 1.85, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 1.15, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 0.82, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 0.61, fill: '#260000' },
      { kategori: 'Ban', nilai: 0.44, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 3, isPeak: false },
      { jam: '09', jumlah: 4, isPeak: false },
      { jam: '10', jumlah: 5, isPeak: false },
      { jam: '11', jumlah: 7, isPeak: true },
      { jam: '12', jumlah: 2, isPeak: false },
      { jam: '13', jumlah: 2, isPeak: false },
      { jam: '14', jumlah: 3, isPeak: false },
      { jam: '15', jumlah: 2, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 7 nota',
  },
  Minggu: {
    periodeLabel: '7 Hari Terakhir · dibandingkan minggu lalu',
    totalPendapatan: 28450000,
    totalPendapatanShort: 'Rp 28,45 jt',
    deltaPendapatan: '+8,4%',
    jumlahTransaksi: '134 Nota',
    deltaTransaksi: '+14 nota',
    rataNilaiNota: formatRupiah(Math.round(28450000 / 134)),
    deltaRata: '+1,9%',
    trenPendapatan: [
      { label: 'Sen', nilai: 3.4 },
      { label: 'Sel', nilai: 3.9 },
      { label: 'Rab', nilai: 3.65 },
      { label: 'Kam', nilai: 4.2 },
      { label: 'Jum', nilai: 4.55 },
      { label: 'Sab', nilai: 5.35 },
      { label: 'Min', nilai: 3.4 },
    ],
    peakLabel: 'Puncak Sabtu · Rp 5,35 jt',
    peakPoint: { label: 'Sab', nilai: 5.35 },
    metodeDonut: [
      { nama: 'Tunai', persen: 35, nominal: 9957500, fill: '#8C0000' },
      { nama: 'QRIS', persen: 35, nominal: 9957500, fill: '#FFE100' },
      { nama: 'Transfer', persen: 30, nominal: 8535000, fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 52 },
      { nama: 'Kampas rem depan', terjual: 39 },
      { nama: 'Busi iridium', terjual: 31 },
      { nama: 'Filter udara', terjual: 24 },
      { nama: 'Rantai & gir set', terjual: 19 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 10.6, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 6.8, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 4.7, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 3.6, fill: '#260000' },
      { kategori: 'Ban', nilai: 2.75, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 14, isPeak: false },
      { jam: '09', jumlah: 21, isPeak: false },
      { jam: '10', jumlah: 28, isPeak: false },
      { jam: '11', jumlah: 36, isPeak: true },
      { jam: '12', jumlah: 12, isPeak: false },
      { jam: '13', jumlah: 11, isPeak: false },
      { jam: '14', jumlah: 15, isPeak: false },
      { jam: '15', jumlah: 10, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 36 nota',
  },
  Bulan: {
    periodeLabel: 'Periode: November 2026 · dibandingkan vs Oktober',
    totalPendapatan: 87500000,
    totalPendapatanShort: 'Rp 87,5 jt',
    deltaPendapatan: '+6,7%',
    jumlahTransaksi: '402 Nota',
    deltaTransaksi: '+31 nota',
    rataNilaiNota: 'Rp 218 rb',
    deltaRata: '-0,8%',
    trenPendapatan: [
      { label: '1', nilai: 4.2 },
      { label: '4', nilai: 4.5 },
      { label: '7', nilai: 2.1 },
      { label: '10', nilai: 2.6 },
      { label: '13', nilai: 3.4 },
      { label: '16', nilai: 1.9 },
      { label: '19', nilai: 2.4 },
      { label: '22', nilai: 3.7 },
      { label: '25', nilai: 2.8 },
      { label: '28', nilai: 3.9 },
    ],
    peakLabel: 'Puncak Rp 4,5 jt',
    peakPoint: { label: '4', nilai: 4.5 },
    metodeDonut: [
      { nama: 'Tunai', persen: 36, nominal: 31500000, fill: '#8C0000' },
      { nama: 'QRIS', persen: 33, nominal: 28875000, fill: '#FFE100' },
      { nama: 'Transfer', persen: 31, nominal: 27125000, fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 88 },
      { nama: 'Kampas rem depan', terjual: 71 },
      { nama: 'Busi iridium', terjual: 59 },
      { nama: 'Filter udara', terjual: 47 },
      { nama: 'Rantai & gir set', terjual: 36 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 32.5, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 20.1, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 15.4, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 11.2, fill: '#260000' },
      { kategori: 'Ban', nilai: 8.3, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 20, isPeak: false },
      { jam: '09', jumlah: 36, isPeak: false },
      { jam: '10', jumlah: 59, isPeak: false },
      { jam: '11', jumlah: 76, isPeak: true },
      { jam: '12', jumlah: 76, isPeak: false },
      { jam: '13', jumlah: 59, isPeak: false },
      { jam: '14', jumlah: 36, isPeak: false },
      { jam: '15', jumlah: 20, isPeak: false },
      { jam: '16', jumlah: 12, isPeak: false },
      { jam: '17', jumlah: 9, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 76 nota',
  },
};

const YEARLY_PRESETS = {
  '2026': {
    periodeLabel: 'Periode: Tahun 2026 · dibandingkan vs Tahun 2025',
    totalPendapatan: 964200000,
    totalPendapatanShort: 'Rp 964,2 jt',
    deltaPendapatan: '+18,3%',
    jumlahTransaksi: '4.418 Nota',
    deltaTransaksi: '+512 nota',
    rataNilaiNota: formatRupiah(Math.round(964200000 / 4418)),
    deltaRata: '+3,4%',
    trenPendapatan: [
      { label: 'Jan', nilai: 68.5 },
      { label: 'Feb', nilai: 71.2 },
      { label: 'Mar', nilai: 74.8 },
      { label: 'Apr', nilai: 79.0 },
      { label: 'Mei', nilai: 82.4 },
      { label: 'Jun', nilai: 85.1 },
      { label: 'Jul', nilai: 81.6 },
      { label: 'Agu', nilai: 84.9 },
      { label: 'Sep', nilai: 86.2 },
      { label: 'Okt', nilai: 82.0 },
      { label: 'Nov', nilai: 87.5 },
      { label: 'Des', nilai: 98.4 },
    ],
    peakLabel: 'Puncak Des · Rp 98,4 jt',
    peakPoint: { label: 'Des', nilai: 98.4 },
    metodeDonut: [
      { nama: 'Tunai', persen: 33, nominal: Math.round(964200000 * 0.33), fill: '#8C0000' },
      { nama: 'QRIS', persen: 38, nominal: Math.round(964200000 * 0.38), fill: '#FFE100' },
      { nama: 'Transfer', persen: 29, nominal: Math.round(964200000 * 0.29), fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 940 },
      { nama: 'Kampas rem depan', terjual: 765 },
      { nama: 'Busi iridium', terjual: 640 },
      { nama: 'Filter udara', terjual: 520 },
      { nama: 'Rantai & gir set', terjual: 410 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 358.0, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 221.4, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 169.6, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 123.4, fill: '#260000' },
      { kategori: 'Ban', nilai: 91.8, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 215, isPeak: false },
      { jam: '09', jumlah: 390, isPeak: false },
      { jam: '10', jumlah: 645, isPeak: false },
      { jam: '11', jumlah: 830, isPeak: true },
      { jam: '12', jumlah: 790, isPeak: false },
      { jam: '13', jumlah: 620, isPeak: false },
      { jam: '14', jumlah: 410, isPeak: false },
      { jam: '15', jumlah: 260, isPeak: false },
      { jam: '16', jumlah: 165, isPeak: false },
      { jam: '17', jumlah: 103, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 830 nota',
  },
  '2025': {
    periodeLabel: 'Periode: Tahun 2025 · dibandingkan vs Tahun 2024',
    totalPendapatan: 815100000,
    totalPendapatanShort: 'Rp 815,1 jt',
    deltaPendapatan: '+11,6%',
    jumlahTransaksi: '3.906 Nota',
    deltaTransaksi: '+340 nota',
    rataNilaiNota: formatRupiah(Math.round(815100000 / 3906)),
    deltaRata: '+2,1%',
    trenPendapatan: [
      { label: 'Jan', nilai: 58.0 },
      { label: 'Feb', nilai: 61.5 },
      { label: 'Mar', nilai: 63.2 },
      { label: 'Apr', nilai: 66.4 },
      { label: 'Mei', nilai: 69.8 },
      { label: 'Jun', nilai: 71.0 },
      { label: 'Jul', nilai: 68.7 },
      { label: 'Agu', nilai: 70.3 },
      { label: 'Sep', nilai: 72.1 },
      { label: 'Okt', nilai: 71.8 },
      { label: 'Nov', nilai: 73.1 },
      { label: 'Des', nilai: 76.2 },
    ],
    peakLabel: 'Puncak Des · Rp 76,2 jt',
    peakPoint: { label: 'Des', nilai: 76.2 },
    metodeDonut: [
      { nama: 'Tunai', persen: 38, nominal: Math.round(815100000 * 0.38), fill: '#8C0000' },
      { nama: 'QRIS', persen: 34, nominal: Math.round(815100000 * 0.34), fill: '#FFE100' },
      { nama: 'Transfer', persen: 28, nominal: Math.round(815100000 * 0.28), fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 810 },
      { nama: 'Kampas rem depan', terjual: 640 },
      { nama: 'Busi iridium', terjual: 515 },
      { nama: 'Filter udara', terjual: 430 },
      { nama: 'Rantai & gir set', terjual: 350 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 302.5, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 187.4, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 143.2, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 104.2, fill: '#260000' },
      { kategori: 'Ban', nilai: 77.8, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 185, isPeak: false },
      { jam: '09', jumlah: 340, isPeak: false },
      { jam: '10', jumlah: 560, isPeak: false },
      { jam: '11', jumlah: 740, isPeak: true },
      { jam: '12', jumlah: 705, isPeak: false },
      { jam: '13', jumlah: 550, isPeak: false },
      { jam: '14', jumlah: 360, isPeak: false },
      { jam: '15', jumlah: 230, isPeak: false },
      { jam: '16', jumlah: 150, isPeak: false },
      { jam: '17', jumlah: 91, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 740 nota',
  },
  '2024': {
    periodeLabel: 'Periode: Tahun 2024 · data tahunan',
    totalPendapatan: 730400000,
    totalPendapatanShort: 'Rp 730,4 jt',
    deltaPendapatan: '+9,2%',
    jumlahTransaksi: '3.566 Nota',
    deltaTransaksi: '+215 nota',
    rataNilaiNota: formatRupiah(Math.round(730400000 / 3566)),
    deltaRata: '+1,5%',
    trenPendapatan: [
      { label: 'Jan', nilai: 52.4 },
      { label: 'Feb', nilai: 55.0 },
      { label: 'Mar', nilai: 57.3 },
      { label: 'Apr', nilai: 59.8 },
      { label: 'Mei', nilai: 61.2 },
      { label: 'Jun', nilai: 63.0 },
      { label: 'Jul', nilai: 60.5 },
      { label: 'Agu', nilai: 62.1 },
      { label: 'Sep', nilai: 63.8 },
      { label: 'Okt', nilai: 64.9 },
      { label: 'Nov', nilai: 65.7 },
      { label: 'Des', nilai: 68.5 },
    ],
    peakLabel: 'Puncak Des · Rp 68,5 jt',
    peakPoint: { label: 'Des', nilai: 68.5 },
    metodeDonut: [
      { nama: 'Tunai', persen: 42, nominal: Math.round(730400000 * 0.42), fill: '#8C0000' },
      { nama: 'QRIS', persen: 31, nominal: Math.round(730400000 * 0.31), fill: '#FFE100' },
      { nama: 'Transfer', persen: 27, nominal: Math.round(730400000 * 0.27), fill: '#260000' },
    ],
    topSpareparts: [
      { nama: 'Oli mesin 0.8 L', terjual: 720 },
      { nama: 'Kampas rem depan', terjual: 580 },
      { nama: 'Busi iridium', terjual: 465 },
      { nama: 'Filter udara', terjual: 385 },
      { nama: 'Rantai & gir set', terjual: 310 },
    ],
    kategoriPendapatan: [
      { kategori: 'Jasa Servis', nilai: 271.0, fill: '#8C0000' },
      { kategori: 'Oli', nilai: 167.9, fill: '#4A0000' },
      { kategori: 'Pengereman', nilai: 128.4, fill: '#FFE100' },
      { kategori: 'Kelistrikan', nilai: 93.5, fill: '#260000' },
      { kategori: 'Ban', nilai: 69.6, fill: '#8C0000' },
    ],
    jamRamai: [
      { jam: '08', jumlah: 170, isPeak: false },
      { jam: '09', jumlah: 310, isPeak: false },
      { jam: '10', jumlah: 515, isPeak: false },
      { jam: '11', jumlah: 675, isPeak: true },
      { jam: '12', jumlah: 640, isPeak: false },
      { jam: '13', jumlah: 500, isPeak: false },
      { jam: '14', jumlah: 330, isPeak: false },
      { jam: '15', jumlah: 210, isPeak: false },
      { jam: '16', jumlah: 140, isPeak: false },
      { jam: '17', jumlah: 86, isPeak: false },
    ],
    peakJamLabel: 'Puncak 11.00 · 675 nota',
  },
};

const RECENT_TRANSACTIONS = [
  {
    nota: 'MM-20261112-007',
    waktu: '14:32',
    kasir: 'Kasir 1',
    pelanggan: 'Pak Rahman · Vario 125',
    metode: 'QRIS',
    total: 230000,
    status: 'Berhasil',
  },
  {
    nota: 'MM-20261112-006',
    waktu: '13:48',
    kasir: 'Kasir 1',
    pelanggan: 'Bu Sari · Honda Beat',
    metode: 'Tunai',
    total: 85000,
    status: 'Berhasil',
  },
  {
    nota: 'MM-20261112-005',
    waktu: '12:15',
    kasir: 'Kasir 2',
    pelanggan: 'Pak Joko · Yamaha NMAX',
    metode: 'Transfer',
    total: 145000,
    status: 'Berhasil',
  },
  {
    nota: 'MM-20261112-004',
    waktu: '11:40',
    kasir: 'Kasir 2',
    pelanggan: 'Dewi · Vario 125',
    metode: 'QRIS',
    total: 120000,
    status: 'Menunggu',
  },
  {
    nota: 'MM-20261112-003',
    waktu: '10:22',
    kasir: 'Kasir 1',
    pelanggan: 'Lalu Ahmad · Supra X',
    metode: 'Tunai',
    total: 310000,
    status: 'Berhasil',
  },
  {
    nota: 'MM-20261112-002',
    waktu: '09:05',
    kasir: 'Kasir 1',
    pelanggan: 'Ibu Ratna · Mio M3',
    metode: 'Transfer',
    total: 65000,
    status: 'Berhasil',
  },
];

function formatJutaLabel(nominal) {
  const jt = nominal / 1000000;
  return `Rp ${jt.toFixed(1).replace('.', ',')} jt`;
}

function formatMonthIndo(ym) {
  if (!ym) return 'Nov 2026';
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

/* 2. Custom Dropdown Bulan (menggantikan popup biru browser pada image_5907cb) */
function MonthPickerDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [selYear, selMonth] = (value || '2026-01').split('-');
  const [viewYear, setViewYear] = useState(selYear || '2026');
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
          {/* Header Navigasi Tahun */}
          <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-[#F4F5F7] mb-2.5">
            <button
              type="button"
              onClick={() => setViewYear((y) => String(Math.max(2024, Number(y) - 1)))}
              disabled={Number(viewYear) <= 2024}
              className="p-1 rounded-md text-[#260000] hover:bg-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-extrabold text-[#260000] tabular-nums">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => String(Math.min(2026, Number(y) + 1)))}
              disabled={Number(viewYear) >= 2026}
              className="p-1 rounded-md text-[#260000] hover:bg-white disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Grid 12 Bulan */}
          <div className="grid grid-cols-4 gap-1.5">
            {MONTHS_ID.map((mName, idx) => {
              const mm = String(idx + 1).padStart(2, '0');
              const isSelected = viewYear === selYear && mm === selMonth;
              const isCurrentDec2026 = viewYear === '2026' && mm === '12';

              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#8C0000] text-[#FFE100] shadow-2xs'
                      : isCurrentDec2026
                      ? 'border border-[#260000]/30 text-[#260000] hover:bg-[#F4F5F7]'
                      : 'text-[#260000] hover:bg-[#F4F5F7]'
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>

          {/* Footer Cepat */}
          <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-[#260000]/10 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                onChange('2026-01');
                setOpen(false);
              }}
              className="text-[#260000]/65 hover:text-[#8C0000] cursor-pointer"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('2026-12');
                setOpen(false);
              }}
              className="text-[#8C0000] hover:underline cursor-pointer"
            >
              Bulan ini (Des 2026)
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
    const [y, m, d] = (value || '2026-11-01').split('-').map(Number);
    return { year: y || 2026, month: (m || 11) - 1, day: d || 1 };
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
                onChange('2026-11-01');
                setOpen(false);
              }}
              className="text-[#260000]/65 hover:text-[#8C0000] cursor-pointer"
            >
              Awal Bulan
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('2026-12-15');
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

  const [period, setPeriod] = useState('Bulan'); // 'Hari' | 'Minggu' | 'Bulan' | 'Tahun' | 'Rentang'
  const [selectedYear, setSelectedYear] = useState('2026');

  const [rangeScope, setRangeScope] = useState('Bulan'); // 'Tanggal' | 'Bulan' | 'Tahun'
  const [rangeDateFrom, setRangeDateFrom] = useState('2026-11-01');
  const [rangeDateTo, setRangeDateTo] = useState('2026-11-30');
  const [rangeMonthFrom, setRangeMonthFrom] = useState('2026-01');
  const [rangeMonthTo, setRangeMonthTo] = useState('2026-12');
  const [rangeYearFrom, setRangeYearFrom] = useState('2024');
  const [rangeYearTo, setRangeYearTo] = useState('2026');

  const [activeCard, setActiveCard] = useState('pendapatan');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [lowStockItems, setLowStockItems] = useState([]);

  const loadLowStock = () => {
    const all = getSpareparts() || [];
    setLowStockItems(all.filter((item) => item.stok < item.minStok));
  };

  useEffect(() => {
    loadLowStock();
    window.addEventListener('spareparts-updated', loadLowStock);
    return () => window.removeEventListener('spareparts-updated', loadLowStock);
  }, []);

  if (currentUser.role !== 'owner') {
    return <DashboardKasir />;
  }

  const currentPeriod = useMemo(() => {
    if (period === 'Hari' || period === 'Minggu' || period === 'Bulan') {
      return PERIOD_DATA[period];
    }

    if (period === 'Tahun') {
      return YEARLY_PRESETS[selectedYear] || YEARLY_PRESETS['2026'];
    }

    // period === 'Rentang'
    if (rangeScope === 'Tanggal') {
      const start = new Date(`${rangeDateFrom}T00:00:00`);
      const end = new Date(`${rangeDateTo}T00:00:00`);
      const days =
        !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())
          ? Math.max(1, Math.round(Math.abs(end - start) / 86400000) + 1)
          : 15;
      const factor = Math.min(31, days) / 30;
      const base = PERIOD_DATA.Bulan;
      const rev = Math.round(base.totalPendapatan * factor);
      const notaTotal = Math.max(1, Math.round(402 * factor));
      const trend = base.trenPendapatan.map((pt) => ({
        label: pt.label,
        nilai: Number((pt.nilai * Math.max(0.4, Math.min(1.25, factor * 1.1))).toFixed(2)),
      }));
      const peakPt = trend.reduce(
        (best, cur) => (cur.nilai > best.nilai ? cur : best),
        trend[0] || { label: '1', nilai: 2.0 }
      );

      return {
        periodeLabel: `Rentang Tanggal: ${formatDateIndo(rangeDateFrom)} s/d ${formatDateIndo(rangeDateTo)} (${days} hari)`,
        totalPendapatan: rev,
        totalPendapatanShort: formatJutaLabel(rev),
        deltaPendapatan: '+7,5%',
        jumlahTransaksi: `${notaTotal} Nota`,
        deltaTransaksi: `${days} hari`,
        rataNilaiNota: formatRupiah(Math.round(rev / Math.max(1, notaTotal))),
        deltaRata: '+1,2%',
        trenPendapatan: trend,
        peakLabel: `Puncak ${peakPt.label} · Rp ${String(peakPt.nilai).replace('.', ',')} jt`,
        peakPoint: peakPt,
        metodeDonut: base.metodeDonut.map((m) => ({
          ...m,
          nominal: Math.round(rev * (m.persen / 100)),
        })),
        topSpareparts: base.topSpareparts.map((sp) => ({
          ...sp,
          terjual: Math.max(1, Math.round(sp.terjual * factor)),
        })),
        kategoriPendapatan: base.kategoriPendapatan.map((k) => ({
          ...k,
          nilai: Number((k.nilai * factor).toFixed(2)),
        })),
        jamRamai: base.jamRamai.map((j) => ({
          ...j,
          jumlah: Math.max(1, Math.round(j.jumlah * factor)),
        })),
        peakJamLabel: `Puncak 11.00 · ${Math.max(1, Math.round(76 * factor))} nota`,
      };
    }

    if (rangeScope === 'Bulan') {
      const [sy, sm] = (rangeMonthFrom || '2026-01').split('-').map(Number);
      const [ey, em] = (rangeMonthTo || '2026-12').split('-').map(Number);
      const monthsCount = Math.max(1, Math.abs((ey - sy) * 12 + (em - sm)) + 1);
      const factor = monthsCount / 12;
      const baseYr = YEARLY_PRESETS['2026'];
      const rev = Math.round(baseYr.totalPendapatan * factor);
      const notaTotal = Math.max(12, Math.round(4418 * factor));
      const trend = baseYr.trenPendapatan.slice(0, Math.min(12, monthsCount));
      const peakPt = trend.reduce(
        (best, cur) => (cur.nilai > best.nilai ? cur : best),
        trend[0] || { label: 'Jan', nilai: 68.5 }
      );

      return {
        periodeLabel: `Rentang Bulan: ${formatMonthIndo(rangeMonthFrom)} s/d ${formatMonthIndo(rangeMonthTo)} (${monthsCount} bln)`,
        totalPendapatan: rev,
        totalPendapatanShort: formatJutaLabel(rev),
        deltaPendapatan: '+15,1%',
        jumlahTransaksi: `${notaTotal} Nota`,
        deltaTransaksi: `${monthsCount} bulan`,
        rataNilaiNota: formatRupiah(Math.round(rev / Math.max(1, notaTotal))),
        deltaRata: '+2,8%',
        trenPendapatan: trend,
        peakLabel: `Puncak ${peakPt.label} · Rp ${String(peakPt.nilai).replace('.', ',')} jt`,
        peakPoint: peakPt,
        metodeDonut: baseYr.metodeDonut.map((m) => ({
          ...m,
          nominal: Math.round(rev * (m.persen / 100)),
        })),
        topSpareparts: baseYr.topSpareparts.map((sp) => ({
          ...sp,
          terjual: Math.max(10, Math.round(sp.terjual * factor)),
        })),
        kategoriPendapatan: baseYr.kategoriPendapatan.map((k) => ({
          ...k,
          nilai: Number((k.nilai * factor).toFixed(1)),
        })),
        jamRamai: baseYr.jamRamai.map((j) => ({
          ...j,
          jumlah: Math.max(10, Math.round(j.jumlah * factor)),
        })),
        peakJamLabel: `Puncak 11.00 · ${Math.max(10, Math.round(830 * factor))} nota`,
      };
    }

    // rangeScope === 'Tahun'
    const y1 = Number(rangeYearFrom) || 2024;
    const y2 = Number(rangeYearTo) || 2026;
    const minYr = Math.min(y1, y2);
    const maxYr = Math.max(y1, y2);
    const listYears = [];
    for (let y = minYr; y <= maxYr; y += 1) {
      listYears.push(String(y));
    }

    const rev = listYears.reduce(
      (sum, yr) => sum + (YEARLY_PRESETS[yr]?.totalPendapatan || 0),
      0
    );
    const notaTotal = listYears.reduce((sum, yr) => {
      const rawNum = Number(
        String(YEARLY_PRESETS[yr]?.jumlahTransaksi || '0').replace(/[^0-9]/g, '')
      );
      return sum + rawNum;
    }, 0);

    const trend = listYears.map((yr) => ({
      label: yr,
      nilai: Number(((YEARLY_PRESETS[yr]?.totalPendapatan || 0) / 1000000).toFixed(1)),
    }));
    const peakPt = trend.reduce(
      (best, cur) => (cur.nilai > best.nilai ? cur : best),
      trend[0] || { label: String(maxYr), nilai: 964.2 }
    );

    const topParts = YEARLY_PRESETS['2026'].topSpareparts.map((sp) => ({
      ...sp,
      terjual: sp.terjual * listYears.length,
    }));

    const kategori = YEARLY_PRESETS['2026'].kategoriPendapatan.map((k) => ({
      ...k,
      nilai: Number((k.nilai * listYears.length).toFixed(1)),
    }));

    const jam = YEARLY_PRESETS['2026'].jamRamai.map((j) => ({
      ...j,
      jumlah: j.jumlah * listYears.length,
    }));

    return {
      periodeLabel: `Rentang Tahun: ${minYr} s/d ${maxYr} (${listYears.length} tahun)`,
      totalPendapatan: rev,
      totalPendapatanShort: formatJutaLabel(rev),
      deltaPendapatan: '+17,4%',
      jumlahTransaksi: `${notaTotal.toLocaleString('id-ID')} Nota`,
      deltaTransaksi: `${listYears.length} tahun`,
      rataNilaiNota: formatRupiah(Math.round(rev / Math.max(1, notaTotal))),
      deltaRata: '+3,1%',
      trenPendapatan: trend,
      peakLabel: `Puncak ${peakPt.label} · Rp ${String(peakPt.nilai).replace('.', ',')} jt`,
      peakPoint: peakPt,
      metodeDonut: [
        { nama: 'Tunai', persen: 37, nominal: Math.round(rev * 0.37), fill: '#8C0000' },
        { nama: 'QRIS', persen: 35, nominal: Math.round(rev * 0.35), fill: '#FFE100' },
        { nama: 'Transfer', persen: 28, nominal: Math.round(rev * 0.28), fill: '#260000' },
      ],
      topSpareparts: topParts,
      kategoriPendapatan: kategori,
      jamRamai: jam,
      peakJamLabel: `Puncak 11.00 · ${(830 * listYears.length).toLocaleString('id-ID')} nota`,
    };
  }, [
    period,
    selectedYear,
    rangeScope,
    rangeDateFrom,
    rangeDateTo,
    rangeMonthFrom,
    rangeMonthTo,
    rangeYearFrom,
    rangeYearTo,
  ]);

  const hasLowStock = lowStockItems.length > 0;
  const lowStockCount = hasLowStock ? lowStockItems.length : 8;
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

  const displayLowStockRows = hasLowStock
    ? lowStockItems.map((item) => ({
        nama: item.nama,
        kategori: item.kategori || 'Suku Cadang',
        stok: item.stok,
        minStok: item.minStok,
      }))
    : [
        { nama: 'Oli mesin 0.8 L', kategori: 'Oli & Cairan', stok: 3, minStok: 8 },
        { nama: 'Kampas rem depan', kategori: 'Rem', stok: 2, minStok: 6 },
        { nama: 'Busi iridium', kategori: 'Kelistrikan', stok: 4, minStok: 6 },
        { nama: 'Filter udara', kategori: 'Mesin', stok: 1, minStok: 5 },
        { nama: 'Rantai & gir set', kategori: 'Ban & Roda', stok: 2, minStok: 4 },
      ];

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
      subtitle: `${currentPeriod.deltaTransaksi} · Rata-rata ${currentPeriod.rataNilaiNota}`,
      isAlert: false,
    },
    {
      id: 'stok',
      title: 'Stok Menipis',
      value: `${lowStockCount} item`,
      subtitle: 'Perlu segera restok!',
      isAlert: true,
    },
  ];

  const displayedTransactions = RECENT_TRANSACTIONS.filter((t) => {
    if (methodFilter === 'Semua') return true;
    if (methodFilter === 'VA') return t.metode === 'Transfer';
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
            {currentPeriod.periodeLabel} · Klik kartu di bawah untuk memfokuskan bagian terkait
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
                <ReferenceDot
                  x={currentPeriod.peakPoint.label}
                  y={currentPeriod.peakPoint.nilai}
                  r={5}
                  fill="#FFE100"
                  stroke="#260000"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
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
            {currentPeriod.topSpareparts.map((sp, idx) => {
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
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#260000]/10">
            <h3 className="font-bold text-[#260000] text-sm">Pendapatan per Kategori</h3>
            <p className="text-[11px] text-[#260000]/60">dalam juta rupiah</p>
          </div>

          <div className="p-5 h-64 w-full">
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
                      stroke={row.isPeak ? '#8C0000' : 'none'}
                      strokeWidth={row.isPeak ? 1.5 : 0}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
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
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8C0000] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#8C0000]" />
                  </span>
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
              {displayLowStockRows.slice(0, 5).map((item) => {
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
              })}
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

        <div className="p-5 overflow-x-auto">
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
      </div>
    </div>
  );
}