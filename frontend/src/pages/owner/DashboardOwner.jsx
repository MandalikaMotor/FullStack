import { useState, useEffect } from 'react';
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
} from 'recharts';
import {
  Wallet,
  Receipt,
  Wrench,
  Box,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { getSpareparts } from '../../utils/sparepartStore';
import { formatRupiah } from '../../utils/formatRupiah';

const HOURLY_DATA = [
  { jam: '08.00', omzet: 350000 },
  { jam: '09.00', omzet: 550000 },
  { jam: '10.00', omzet: 820000 },
  { jam: '11.00', omzet: 1100000 },
  { jam: '12.00', omzet: 450000 },
  { jam: '13.00', omzet: 700000 },
  { jam: '14.00', omzet: 950000 },
  { jam: '15.00', omzet: 400000 },
];

const PAYMENT_SUMMARY = [
  { metode: 'QRIS', jumlahTrx: 12, nominal: 2535000, color: 'bg-[#8C0000]' },
  { metode: 'Tunai', jumlahTrx: 7, nominal: 1510000, color: 'bg-[#FFE100]' },
  { metode: 'Virtual Account', jumlahTrx: 4, nominal: 830000, color: 'bg-[#260000]' },
];

const RECENT_TRANSACTIONS = [
  {
    nota: 'MM-1112-007',
    pelanggan: 'Pak Rahman · Vario 125',
    metode: 'QRIS',
    total: 230000,
    status: 'Lunas',
  },
  {
    nota: 'MM-1112-006',
    pelanggan: 'Bu Sari · Honda Beat',
    metode: 'QRIS',
    total: 185000,
    status: 'Lunas',
  },
  {
    nota: 'MM-1112-005',
    pelanggan: 'Pak Joko · Yamaha NMAX',
    metode: 'Tunai',
    total: 342000,
    status: 'Lunas',
  },
  {
    nota: 'MM-1112-004',
    pelanggan: 'Dewi · Vario 125',
    metode: 'VA BCA',
    total: 95000,
    status: 'Menunggu',
  },
  {
    nota: 'MM-1112-003',
    pelanggan: 'Lalu Ahmad · Supra X',
    metode: 'QRIS',
    total: 1250000,
    status: 'Lunas',
  },
  {
    nota: 'MM-1112-001',
    pelanggan: 'Ibu Ratna · Mio M3',
    metode: 'VA BNI',
    total: 275000,
    status: 'Menunggu',
  },
];

const ACTIVE_SERVICES = [
  {
    id: 'SRV-01',
    pelanggan: 'Pak Rahman',
    kendaraan: 'Vario 125 · DR 1234 AB',
    layanan: 'Servis rutin ringan + ganti kampas rem',
    mekanik: 'Dedi',
    estimasi: 'Selesai',
  },
  {
    id: 'SRV-02',
    pelanggan: 'Bu Sari',
    kendaraan: 'Honda Beat · DR 2210 CD',
    layanan: 'Ganti oli mesin & filter udara',
    mekanik: 'Rafi',
    estimasi: 'Selesai',
  },
  {
    id: 'SRV-03',
    pelanggan: 'Pak Joko',
    kendaraan: 'Yamaha NMAX · DR 5521 EF',
    layanan: 'Servis CVT & kampas rem belakang',
    mekanik: 'Rafi',
    estimasi: 'Dikerjakan',
  },
  {
    id: 'SRV-04',
    pelanggan: 'Dewi',
    kendaraan: 'Vario 125 · DR 7788 GH',
    layanan: 'Cek kelistrikan & ganti busi',
    mekanik: 'Dedi',
    estimasi: 'Dikerjakan',
  },
  {
    id: 'SRV-05',
    pelanggan: 'Lalu Ahmad',
    kendaraan: 'Supra X · DR 3342 IJ',
    layanan: 'Overhaul mesin & setel rantai',
    mekanik: 'Rafi',
    estimasi: 'Dikerjakan',
  },
  {
    id: 'SRV-06',
    pelanggan: 'Ibu Ratna',
    kendaraan: 'Mio M3 · DR 4410 MN',
    layanan: 'Ganti ban luar depan & belakang',
    mekanik: 'Dedi',
    estimasi: 'Dikerjakan',
  },
];

function ExactOmzetTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;

  const nominal = Number(payload[0].value) || 0;

  return (
    <div className="px-3.5 py-2 rounded-xl bg-[#260000] text-[#FFE100] font-black text-xs sm:text-sm shadow-lg border border-[#8C0000]/50 whitespace-nowrap">
      {formatRupiah(nominal)}
    </div>
  );
}

export default function DashboardOwner() {
  const user = JSON.parse(localStorage.getItem('user')) || { role: 'kasir' };
  const isOwner = user.role === 'owner';

  const [activeCard, setActiveCard] = useState('pendapatan');
  const [trxStatusFilter, setTrxStatusFilter] = useState('Semua');
  const [lowStockItems, setLowStockItems] = useState([]);

  const loadLowStock = () => {
    const all = getSpareparts();
    setLowStockItems(all.filter((item) => item.stok < item.minStok));
  };

  useEffect(() => {
    loadLowStock();
    window.addEventListener('spareparts-updated', loadLowStock);
    return () => window.removeEventListener('spareparts-updated', loadLowStock);
  }, []);

  const hasLowStock = lowStockItems.length > 0;
  const totalNominalMetode = PAYMENT_SUMMARY.reduce((s, m) => s + m.nominal, 0);

  const kpiCards = [
    {
      id: 'pendapatan',
      title: 'Pendapatan Hari Ini',
      value: formatRupiah(4875000),
      subtitle: '+12% dari kemarin',
      subtitleColorActive: 'text-green-300',
      subtitleColorInactive: 'text-green-600',
      icon: Wallet,
      isAlert: false,
    },
    {
      id: 'transaksi',
      title: 'Total Transaksi',
      value: '23',
      subtitle: '5 menunggu pembayaran',
      subtitleColorActive: 'text-gray-200',
      subtitleColorInactive: 'text-gray-400',
      icon: Receipt,
      isAlert: false,
    },
    {
      id: 'servis',
      title: 'Servis Berjalan',
      value: '6',
      subtitle: '2 selesai · 4 dikerjakan',
      subtitleColorActive: 'text-gray-200',
      subtitleColorInactive: 'text-gray-400',
      icon: Wrench,
      isAlert: false,
    },
    {
      id: 'stok',
      title: 'Stok Menipis',
      value: `${lowStockItems.length} item`,
      subtitle: hasLowStock ? 'Perlu segera restok!' : 'Semua stok aman',
      subtitleColorActive: 'text-[#FFE100]',
      subtitleColorInactive: hasLowStock ? 'text-red-600' : 'text-green-600',
      icon: Box,
      isAlert: hasLowStock,
    },
  ];

  const displayedTransactions = RECENT_TRANSACTIONS.filter((t) =>
    trxStatusFilter === 'Semua' ? true : t.status === trxStatusFilter
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Main Dashboard</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Klik salah satu kartu ringkasan di bawah untuk melihat rincian detailnya
        </p>
      </div>

      {/* BARIS 1: 4 KARTU KPI INTERAKTIF DENGAN HIGHLIGHT KEDAP-KEDIP PADA STOK MENIPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isSelected = activeCard === card.id;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setActiveCard(card.id);
                if (card.id === 'transaksi') setTrxStatusFilter('Semua');
              }}
              className={`relative text-left p-5 rounded-3xl transition-all duration-200 cursor-pointer border ${
                isSelected
                  ? 'bg-[#8C0000] text-white border-[#8C0000] shadow-md -translate-y-0.5'
                  : card.isAlert
                  ? 'bg-red-50/90 text-[#260000] border-red-400 ring-2 ring-red-400/50 shadow-md hover:bg-red-100/70'
                  : 'bg-white text-[#260000] border-gray-100 shadow-sm hover:border-[#8C0000]/40 hover:shadow'
              }`}
            >
              {/* Indikator Ping Berkedip jika Stok Menipis > 0 */}
              {card.isAlert && (
                <span className="absolute top-4 right-4 flex h-3.5 w-3.5">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-80 ${
                      isSelected ? 'bg-[#FFE100]' : 'bg-red-600'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-3.5 w-3.5 ${
                      isSelected ? 'bg-[#FFE100]' : 'bg-red-600'
                    }`}
                  />
                </span>
              )}

              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#FFE100] text-[#8C0000]'
                      : card.isAlert
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-[#FFE100] text-[#260000]'
                  }`}
                >
                  <Icon size={16} />
                </div>
                <span
                  className={`text-xs font-bold ${
                    isSelected
                      ? 'text-gray-200'
                      : card.isAlert
                      ? 'text-red-800'
                      : 'text-gray-500'
                  }`}
                >
                  {card.title}
                </span>
              </div>

              <p
                className={`text-2xl font-black mt-3 ${
                  isSelected
                    ? 'text-[#FFE100]'
                    : card.isAlert
                    ? 'text-red-700'
                    : 'text-[#260000]'
                }`}
              >
                {card.value}
              </p>

              <p
                className={`text-[11px] mt-1 font-extrabold ${
                  card.isAlert ? 'animate-pulse' : ''
                } ${isSelected ? card.subtitleColorActive : card.subtitleColorInactive}`}
              >
                {card.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* KONTEN KHUSUS TAB: PENDAPATAN HARI INI */}
      {activeCard === 'pendapatan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-extrabold text-[#260000] text-base">Pendapatan per Jam</h3>
              <span className="px-3 py-1 rounded-full bg-[#F5F1F1] text-[#8C0000] text-xs font-bold">
                Hari ini
              </span>
            </div>
            <p className="text-xs text-gray-400 mb-4">Dalam rupiah</p>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={HOURLY_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="jam" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`}
                  />
                  <Tooltip
                    content={<ExactOmzetTooltip />}
                    cursor={{ fill: '#8C0000', fillOpacity: 0.08, radius: 10 }}
                  />
                  <Bar dataKey="omzet" radius={[8, 8, 0, 0]}>
                    {HOURLY_DATA.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx === HOURLY_DATA.length - 1 ? '#FFE100' : '#8C0000'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">Metode Pembayaran</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Rincian nominal & jumlah dari 23 transaksi
              </p>

              <div className="mt-5 space-y-4">
                {PAYMENT_SUMMARY.map((item) => {
                  const widthPct = Math.round((item.nominal / totalNominalMetode) * 100);
                  return (
                    <div key={item.metode} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                          <span className="font-bold text-[#260000]">{item.metode}</span>
                          <span className="text-xs text-gray-400">({item.jumlahTrx} trx)</span>
                        </div>
                        <span className="font-extrabold text-[#8C0000]">
                          {formatRupiah(item.nominal)}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full ${item.color}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-gray-100 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-gray-500 font-semibold">Total Masuk Terverifikasi</span>
              <span className="font-black text-[#260000]">
                {formatRupiah(totalNominalMetode)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* KONTEN KHUSUS TAB: TOTAL TRANSAKSI */}
      {activeCard === 'transaksi' && (
        <div className="space-y-6">
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">
                  Rincian Status Transaksi Hari Ini (23 Nota)
                </h3>
                <p className="text-xs text-gray-400">
                  Filter daftar transaksi di bawah berdasarkan status pembayaran
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Semua', 'Lunas', 'Menunggu'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTrxStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      trxStatusFilter === st
                        ? 'bg-[#260000] text-[#FFE100]'
                        : 'bg-[#F5F1F1] text-[#260000] hover:bg-gray-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-green-50 border border-green-100">
                <p className="text-xs font-bold text-green-800">Transaksi Lunas</p>
                <p className="text-xl font-black text-green-700 mt-1">17 Nota</p>
                <p className="text-[11px] text-green-700 mt-0.5">{formatRupiah(4505000)}</p>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
                <p className="text-xs font-bold text-amber-800">Menunggu Pembayaran</p>
                <p className="text-xl font-black text-amber-700 mt-1">5 Nota</p>
                <p className="text-[11px] text-amber-700 mt-0.5">{formatRupiah(370000)}</p>
              </div>
              <div className="p-4 rounded-2xl bg-red-50 border border-red-100">
                <p className="text-xs font-bold text-red-800">Dibatalkan</p>
                <p className="text-xl font-black text-red-700 mt-1">1 Nota</p>
                <p className="text-[11px] text-red-700 mt-0.5">{formatRupiah(120000)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-[#260000] text-base">
                Transaksi Terbaru {trxStatusFilter !== 'Semua' ? `(${trxStatusFilter})` : ''}
              </h3>
              <Link
                to="/riwayat"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#8C0000] hover:underline"
              >
                Lihat semua <ArrowRight size={14} />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                    <th className="py-2.5 pr-2">No. Nota</th>
                    <th className="py-2.5 px-2">Pelanggan</th>
                    <th className="py-2.5 px-2">Metode</th>
                    <th className="py-2.5 px-2">Total</th>
                    <th className="py-2.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {displayedTransactions.map((trx) => (
                    <tr key={trx.nota} className="hover:bg-gray-50">
                      <td className="py-3 pr-2 font-bold text-[#8C0000] whitespace-nowrap">
                        {trx.nota}
                      </td>
                      <td className="py-3 px-2 font-semibold text-[#260000]">{trx.pelanggan}</td>
                      <td className="py-3 px-2 text-xs text-gray-500">{trx.metode}</td>
                      <td className="py-3 px-2 font-extrabold text-[#260000] whitespace-nowrap">
                        {formatRupiah(trx.total)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${
                            trx.status === 'Lunas'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-amber-100 text-amber-800'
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
      )}

      {/* KONTEN KHUSUS TAB: SERVIS BERJALAN */}
      {activeCard === 'servis' && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">
                Daftar Antrean & Servis Berjalan (6 Unit)
              </h3>
              <p className="text-xs text-gray-400">
                Pantauan status pengerjaan mekanik di bengkel hari ini
              </p>
            </div>
            <Link
              to="/kasir/transaksi"
              className="px-4 py-2 rounded-full bg-[#FFE100] text-[#260000] text-xs font-extrabold hover:bg-[#f5d800] transition self-start sm:self-auto"
            >
              + Input Servis Baru
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ACTIVE_SERVICES.map((srv) => (
              <div
                key={srv.id}
                className="p-4 rounded-2xl bg-[#FBF8F8] border border-gray-100 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-[#8C0000]">{srv.id}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        srv.estimasi === 'Selesai'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {srv.estimasi === 'Selesai' ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {srv.estimasi}
                    </span>
                  </div>
                  <p className="font-extrabold text-sm text-[#260000] mt-1.5">{srv.pelanggan}</p>
                  <p className="text-xs text-gray-500">{srv.kendaraan}</p>
                  <p className="text-xs font-semibold text-[#260000] mt-2">{srv.layanan}</p>
                </div>

                <div className="pt-2 border-t border-gray-200/70 flex items-center justify-between text-[11px]">
                  <span className="text-gray-400">Mekanik bertugas</span>
                  <span className="font-extrabold text-[#260000]">{srv.mekanik}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KONTEN KHUSUS TAB: STOK MENIPIS */}
      {activeCard === 'stok' && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-gray-100 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  hasLowStock
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-[#FFE100] text-[#8C0000]'
                }`}
              >
                <AlertTriangle size={18} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">
                  Stok Suku Cadang Menipis ({lowStockItems.length} Item)
                </h3>
                <p className="text-xs text-gray-400">
                  Item yang jumlah stoknya berada di bawah batas minimum gudang
                </p>
              </div>
            </div>
            <Link
              to="/stok"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#8C0000] text-white text-xs font-extrabold hover:bg-[#260000] transition self-start sm:self-auto"
            >
              <span>{isOwner ? 'Restok di Gudang' : 'Lihat Stok Gudang'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {!hasLowStock ? (
            <div className="p-8 rounded-2xl bg-green-50/70 border border-green-100 text-green-800 text-xs sm:text-sm font-bold text-center">
              Tidak ada stok suku cadang yang menipis saat ini. Semua stok dalam kondisi aman.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lowStockItems.map((item) => {
                const need = Math.max(1, item.minStok - item.stok);
                const pct = Math.min(100, Math.round((item.stok / Math.max(1, item.minStok)) * 100));

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-red-50/60 border border-red-200 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-1.5 flex h-2.5 w-2.5 shrink-0">
                          <span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-red-500 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600" />
                        </span>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-gray-500">
                            {item.kategori}
                          </span>
                          <p className="font-extrabold text-sm text-[#260000]">{item.nama}</p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#FFE100] text-[#260000] font-extrabold text-xs shrink-0 animate-pulse">
                        Kurang {need} pcs
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Batas minimum: {item.minStok} pcs</span>
                        <span className="font-extrabold text-red-700">Sisa {item.stok} pcs</span>
                      </div>
                      <div className="w-full h-2 bg-red-100 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-red-600 rounded-full"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}