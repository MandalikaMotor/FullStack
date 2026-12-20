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
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { getSpareparts } from '../../utils/sparepartStore';
import { formatRupiah } from '../../utils/formatRupiah';
import api from '../../services/api';

const PAYMENT_META = [
  { key: 'QRIS', label: 'Pembayaran QRIS', metode: 'QRIS', color: 'bg-[#8C0000]' },
  { key: 'Tunai', label: 'Pembayaran Tunai', metode: 'Tunai', color: 'bg-[#FFE100]' },
  { key: 'VA', label: 'Virtual Account', metode: 'Virtual Account', color: 'bg-[#260000]' },
];

function ExactOmzetTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const nominal = Number(payload[0].value) || 0;

  return (
    <div className="px-3 py-1.5 rounded-lg bg-[#260000] text-[#FFE100] font-extrabold text-xs shadow-lg border border-[#8C0000]/50 whitespace-nowrap tabular-nums">
      {formatRupiah(nominal)}
    </div>
  );
}

export default function DashboardKasir() {
  const [activeCard, setActiveCard] = useState('pendapatan');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [lowStockItems, setLowStockItems] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [paymentSummary, setPaymentSummary] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [todayTransactionCount, setTodayTransactionCount] = useState(0);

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

        const today = new Date();
        const todayRows = rows.filter((trx) => {
          const date = new Date(trx.isoDate || trx.tanggalIso);
          return (
            !Number.isNaN(date.getTime()) &&
            date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth() &&
            date.getDate() === today.getDate()
          );
        });

        const paidRows = todayRows.filter((trx) => trx.status === 'Lunas');

        setTodayRevenue(
          paidRows.reduce((sum, trx) => sum + (Number(trx.total) || 0), 0)
        );
        setTodayTransactionCount(todayRows.length);

        setPaymentSummary(
          PAYMENT_META.map((meta) => {
            const matching = paidRows.filter((trx) => trx.metode === meta.metode);
            return {
              key: meta.key,
              metode: meta.metode,
              jumlahTrx: matching.length,
              nominal: matching.reduce(
                (sum, trx) => sum + (Number(trx.total) || 0),
                0
              ),
            };
          })
        );

        const hourlyTotals = {};
        paidRows.forEach((trx) => {
          const date = new Date(trx.isoDate || trx.tanggalIso);
          const hour = date.getHours();
          hourlyTotals[hour] =
            (hourlyTotals[hour] || 0) + (Number(trx.total) || 0);
        });

        setHourlyData(
          Object.keys(hourlyTotals)
            .map(Number)
            .sort((a, b) => a - b)
            .map((hour) => ({
              jam: `${String(hour).padStart(2, '0')}:00`,
              omzet: hourlyTotals[hour],
            }))
        );

        setRecentTransactions(
          [...todayRows]
            .sort(
              (a, b) =>
                new Date(b.isoDate || b.tanggalIso) -
                new Date(a.isoDate || a.tanggalIso)
            )
            .slice(0, 10)
            .map((trx) => ({
              nota: trx.id || trx.fullId || '-',
              status: trx.status || '-',
              pelanggan: trx.pelanggan || 'Pelanggan Umum',
              metode: trx.metode || '-',
              total: Number(trx.total) || 0,
            }))
        );
      } catch (error) {
        console.error('Gagal memuat transaksi dashboard kasir:', error);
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
  const hasLowStock = lowStockItems.length > 0;
  const totalNominalMetode = paymentSummary.reduce((s, m) => s + (Number(m.nominal) || 0), 0);

  const getMethodSummary = (key, metodeName) => {
    const found = paymentSummary.find(
      (item) => item.metode === metodeName || item.key === key
    );
    return {
      jumlahTrx: Number(found?.jumlahTrx) || 0,
      nominal: Number(found?.nominal) || 0,
    };
  };

  const kpiCards = [
    {
      id: 'pendapatan',
      title: 'Pendapatan Hari Ini',
      value: formatRupiah(todayRevenue),
      subtitle: todayTransactionCount > 0 ? 'Rekap shift hari ini' : 'Belum ada transaksi hari ini',
      isAlert: false,
    },
    {
      id: 'transaksi',
      title: 'Total Transaksi',
      value: `${todayTransactionCount} Nota`,
      subtitle:
        todayTransactionCount > 0
          ? 'Semua transaksi tercatat'
          : 'Belum ada nota tercatat',
      isAlert: false,
    },
    {
      id: 'stok',
      title: 'Stok Menipis',
      value: `${lowStockItems.length} item`,
      subtitle: hasLowStock ? 'Perlu segera restok!' : 'Semua stok gudang aman',
      isAlert: hasLowStock,
    },
  ];

  const displayedTransactions = recentTransactions.filter((t) => {
    if (methodFilter === 'Semua') return true;
    if (methodFilter === 'VA') return t.metode === 'Virtual Account' || (t.metode || '').startsWith('VA');
    return t.metode === methodFilter;
  });

  return (
    <div className="space-y-5 min-w-0">
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold text-[#260000] break-words">Main Dashboard</h2>
        <p className="text-xs text-[#260000]/65 mt-0.5 break-words">
          Klik salah satu kartu ringkasan di bawah untuk melihat rincian detailnya
        </p>
      </div>

      {/* BARIS 1: 3 KARTU KPI INTERAKTIF */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-w-0">
        {kpiCards.map((card) => {
          const isSelected = activeCard === card.id;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setActiveCard(card.id);
                if (card.id === 'transaksi') setMethodFilter('Semua');
              }}
              className={`relative min-w-0 overflow-hidden text-left p-4 sm:p-5 rounded-xl transition-all duration-150 cursor-pointer border outline-none ${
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
                className={`text-xs font-bold break-words ${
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
                className={`text-lg sm:text-2xl font-extrabold mt-2 tabular-nums break-words ${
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
                className={`text-[11px] mt-1 font-bold break-words ${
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

      {/* KONTEN KHUSUS TAB: PENDAPATAN HARI INI */}
      {activeCard === 'pendapatan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-w-0">
          <div className="lg:col-span-7 min-w-0 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-[#260000] text-sm truncate">Pendapatan per Jam</h3>
                <p className="text-[11px] text-[#260000]/60">Dalam rupiah</p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#FFE100]/30 text-[#8C0000] text-xs font-bold shrink-0">
                Hari ini
              </span>
            </div>

            <div className="p-5 h-64 w-full">
              {hourlyData.length === 0 ? (
                <div className="h-full rounded-lg bg-[#F4F5F7] border border-dashed border-[#260000]/15 flex items-center justify-center text-xs text-[#260000]/55 font-semibold">
                  Belum ada data pendapatan per jam hari ini.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ececec" />
                    <XAxis dataKey="jam" tick={{ fontSize: 12, fill: '#260000' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#260000' }}
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`}
                    />
                    <Tooltip
                      content={<ExactOmzetTooltip />}
                      cursor={{ fill: '#8C0000', fillOpacity: 0.06, radius: 6 }}
                    />
                    <Bar dataKey="omzet" radius={[6, 6, 0, 0]}>
                      {hourlyData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={idx === hourlyData.length - 1 ? '#FFE100' : '#8C0000'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 bg-white rounded-xl border border-[#260000]/12 shadow-2xs flex flex-col justify-between overflow-hidden">
            <div>
              <div className="px-5 py-3.5 border-b border-[#260000]/10">
                <h3 className="font-bold text-[#260000] text-sm">Metode Pembayaran</h3>
                <p className="text-[11px] text-[#260000]/60 mt-0.5">
                  Rincian nominal &amp; jumlah dari {todayTransactionCount} transaksi lunas
                </p>
              </div>

              <div className="p-5 space-y-4">
                {PAYMENT_META.map((meta) => {
                  const summary = getMethodSummary(meta.key, meta.metode);
                  const widthPct =
                    totalNominalMetode > 0
                      ? Math.round((summary.nominal / totalNominalMetode) * 100)
                      : 0;
                  return (
                    <div key={meta.metode} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.color}`} />
                          <span className="font-bold text-[#260000] truncate">{meta.metode}</span>
                          <span className="text-xs text-[#260000]/60 shrink-0">
                            ({summary.jumlahTrx} trx)
                          </span>
                        </div>
                        <span className="font-extrabold text-[#8C0000] tabular-nums shrink-0">
                          {formatRupiah(summary.nominal)}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className={`h-full rounded-full ${meta.color}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#F4F5F7] border-t border-[#260000]/10 flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="text-[#260000]/70 font-semibold">Total Masuk Terverifikasi</span>
              <span className="font-extrabold text-[#260000] tabular-nums shrink-0">
                {formatRupiah(totalNominalMetode)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* KONTEN KHUSUS TAB: TOTAL TRANSAKSI */}
      {activeCard === 'transaksi' && (
        <div className="space-y-5 min-w-0">
          <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#260000]/10">
              <h3 className="font-bold text-[#260000] text-sm">
                Rekap Transaksi Selesai Hari Ini ({todayTransactionCount} Nota)
              </h3>
              <p className="text-[11px] text-[#260000]/60">
                Seluruh nota tercatat setelah layanan servis &amp; suku cadang selesai dibayar
              </p>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
              {PAYMENT_META.map((meta, idx) => {
                const summary = getMethodSummary(meta.key, meta.metode);
                const isPrimary = idx === 0;
                return (
                  <div
                    key={meta.key}
                    className={`p-4 rounded-lg min-w-0 ${
                      isPrimary
                        ? 'bg-[#8C0000] text-white'
                        : 'bg-[#F4F5F7] border border-[#260000]/12'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        isPrimary ? 'text-white/85' : 'text-[#260000]'
                      }`}
                    >
                      {meta.label}
                    </p>
                    <p
                      className={`text-xl font-extrabold mt-1 tabular-nums ${
                        isPrimary ? 'text-[#FFE100]' : 'text-[#8C0000]'
                      }`}
                    >
                      {summary.jumlahTrx} Nota
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 tabular-nums ${
                        isPrimary ? 'text-white/85' : 'text-[#260000]/65'
                      }`}
                    >
                      {formatRupiah(summary.nominal)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden min-w-0">
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="font-bold text-[#260000] text-sm">Transaksi Terbaru</h3>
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
                className="inline-flex items-center gap-1 text-xs font-bold text-[#8C0000] hover:underline shrink-0"
              >
                Lihat semua <ArrowRight size={14} />
              </Link>
            </div>

            {displayedTransactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#260000]/55 font-semibold">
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
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#FFE100]/35 text-[#260000] shrink-0">
                          {trx.status}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#260000] break-words">
                        {trx.pelanggan}
                      </p>

                      <div className="flex items-center justify-between pt-1.5 border-t border-[#260000]/10 text-xs">
                        <span className="text-[#260000]/65">{trx.metode}</span>
                        <span className="font-extrabold text-[#260000] tabular-nums">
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
                        <th className="py-2.5 pr-2">No. Nota</th>
                        <th className="py-2.5 px-2">Pelanggan</th>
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
                          <td className="py-3 px-2 font-semibold text-[#260000]">{trx.pelanggan}</td>
                          <td className="py-3 px-2 text-xs text-[#260000]/65">{trx.metode}</td>
                          <td className="py-3 px-2 font-extrabold text-[#260000] whitespace-nowrap tabular-nums">
                            {formatRupiah(trx.total)}
                          </td>
                          <td className="py-3 pl-2 text-right">
                            <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#FFE100]/35 text-[#260000]">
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
      )}

      {/* KONTEN KHUSUS TAB: STOK MENIPIS */}
      {activeCard === 'stok' && (
        <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden min-w-0">
          <div className="px-5 py-3.5 border-b border-[#260000]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle size={18} className="text-[#8C0000] shrink-0" />
              <div className="min-w-0">
                <h3 className="font-bold text-[#260000] text-sm">
                  Stok Suku Cadang Menipis ({lowStockItems.length} Item)
                </h3>
                <p className="text-[11px] text-[#260000]/60">
                  Item yang jumlah stoknya berada di bawah batas minimum gudang
                </p>
              </div>
            </div>

            <Link
              to="/stok"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8C0000] hover:bg-[#4A0000] text-white text-xs font-bold transition self-start sm:self-auto shrink-0"
            >
              <span>Lihat Stok Gudang</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="p-5">
            {!hasLowStock ? (
              <div className="p-8 rounded-lg bg-[#F4F5F7] border border-[#260000]/12 text-[#260000] text-xs sm:text-sm font-bold text-center">
                Tidak ada stok suku cadang yang menipis saat ini. Semua stok dalam kondisi aman.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {lowStockItems.map((item) => {
                  const need = Math.max(1, item.minStok - item.stok);
                  const pct = Math.min(
                    100,
                    Math.round((item.stok / Math.max(1, item.minStok)) * 100)
                  );

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-lg bg-[#FFE100]/15 border border-[#8C0000]/30 space-y-2.5 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="mt-1.5 flex h-2.5 w-2.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-[#8C0000] opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#8C0000]" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase text-[#8C0000]">
                              {item.kategori}
                            </span>
                            <p className="font-bold text-sm text-[#260000] break-words">
                              {item.nama}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#FFE100] text-[#260000] font-extrabold text-xs shrink-0 tabular-nums animate-pulse">
                          Kurang {need} pcs
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs gap-2">
                          <span className="text-[#260000]/65">
                            Batas minimum: {item.minStok} pcs
                          </span>
                          <span className="font-extrabold text-[#8C0000] tabular-nums shrink-0">
                            Sisa {item.stok} pcs
                          </span>
                        </div>
                        <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-[#260000]/10">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full bg-[#8C0000] rounded-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
