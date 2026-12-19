import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileText,
  BarChart3,
  Link2,
  ArrowRight,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
  Calendar,
  Sparkles,
  Package,
  Tag,
  TrendingDown,
  Check,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LabelList,
} from 'recharts';
import { requestAIAnomalyDetailAnalysis } from '../../services/aiAnomalyService';
import { formatRupiah } from '../../utils/formatRupiah';
import CustomSelect from '../../components/CustomSelect';
import FailureBanner from '../../components/FailureBanner';

const PERIOD_OPTIONS = ['7 hari terakhir', '14 hari terakhir', '30 hari terakhir'];
const ANOMALY_STORAGE_KEY = 'mandalika_anomalies_v1';

const ANOMALY_CATEGORIES = [
  'Ketidaksesuaian Nominal',
  'Jumlah Barang Tidak Biasa',
  'Harga Tidak Wajar',
  'Penjualan di Bawah Modal',
];

const CATEGORY_FILTER_OPTIONS = ['Semua Kategori', ...ANOMALY_CATEGORIES];
const STATUS_FILTER_OPTIONS = ['Semua Status', 'Belum Ditinjau', 'Selesai'];

const GROUP_SECTIONS = [
  {
    key: 'Ketidaksesuaian Nominal',
    title: 'Ketidaksesuaian Nominal',
    icon: AlertTriangle,
    iconColor: 'text-red-600',
    pillStyle: 'bg-red-100 text-red-700',
  },
  {
    key: 'Jumlah Barang Tidak Biasa',
    title: 'Jumlah Barang Tidak Biasa',
    icon: Package,
    iconColor: 'text-amber-600',
    pillStyle: 'bg-amber-100 text-amber-800',
  },
  {
    key: 'Harga Tidak Wajar',
    title: 'Harga Tidak Wajar',
    icon: Tag,
    iconColor: 'text-[#8C0000]',
    pillStyle: 'bg-[#FFE100]/45 text-[#260000]',
  },
  {
    key: 'Penjualan di Bawah Modal',
    title: 'Penjualan di Bawah Modal',
    icon: TrendingDown,
    iconColor: 'text-slate-700',
    pillStyle: 'bg-slate-100 text-slate-700',
  },
];

const DEFAULT_SEED_ANOMALIES = [
  {
    id: 'ANM-101',
    kategori: 'Ketidaksesuaian Nominal',
    kategoriSingkat: 'Nominal',
    nomorTransaksi: 'MM-1218-204',
    tanggalWaktu: '18 Des 2026 · 14:20',
    hari: 'Jum',
    totalTagihan: 485000,
    nominalDiterima: 420000,
    selisih: 65000,
    metodePembayaran: 'Tunai',
    kasir: 'Rina',
    statusPembayaran: 'Lunas',
    status: 'Belum Ditinjau',
    deskripsiSingkat: 'Uang diterima lebih rendah dari total tagihan nota',
    analisisAI: '',
  },
  {
    id: 'ANM-102',
    kategori: 'Jumlah Barang Tidak Biasa',
    kategoriSingkat: 'Qty',
    nomorTransaksi: 'MM-1217-118',
    tanggalWaktu: '17 Des 2026 · 16:05',
    hari: 'Kam',
    totalTagihan: 960000,
    nominalDiterima: 960000,
    selisih: 0,
    metodePembayaran: 'QRIS',
    kasir: 'Budi',
    statusPembayaran: 'Lunas',
    status: 'Belum Ditinjau',
    deskripsiSingkat: 'Pembelian 12 botol oli dalam satu transaksi servis',
    analisisAI: '',
  },
  {
    id: 'ANM-103',
    kategori: 'Penjualan di Bawah Modal',
    kategoriSingkat: 'Margin',
    nomorTransaksi: 'MM-1216-089',
    tanggalWaktu: '16 Des 2026 · 11:40',
    hari: 'Rab',
    totalTagihan: 135000,
    nominalDiterima: 135000,
    selisih: 0,
    metodePembayaran: 'VA BCA',
    kasir: 'Rina',
    statusPembayaran: 'Lunas',
    status: 'Selesai',
    deskripsiSingkat: 'Harga kampas rem tercatat di bawah harga beli gudang',
    analisisAI: 'Terdeteksi diskon manual di bawah HPP. Disarankan cek otorisasi kasir.',
  },
];

function loadInitialAnomalies() {
  try {
    const raw = localStorage.getItem(ANOMALY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_SEED_ANOMALIES;
}

function CustomTrendTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-[#260000] text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-md">
      <span>{row.hari}: </span>
      <span className="text-[#FFE100] font-black">{row.jumlah} anomali</span>
    </div>
  );
}

export default function DeteksiAnomali() {
  const [anomalies, setAnomalies] = useState(() => loadInitialAnomalies());

  const [viewMode, setViewMode] = useState('overview');
  const [selectedAnomalyId, setSelectedAnomalyId] = useState(null);

  const [period, setPeriod] = useState('7 hari terakhir');
  const [isTrendOpen, setIsTrendOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua Kategori');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);
  const [anomalyBannerFailed, setAnomalyBannerFailed] = useState(false);
  const [decisionPopup, setDecisionPopup] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(ANOMALY_STORAGE_KEY, JSON.stringify(anomalies));
    } catch {}
  }, [anomalies]);

  useEffect(() => {
    const apiBase = import.meta.env?.VITE_API_URL || '';
    if (!apiBase) return;

    fetch(`${apiBase.replace(/\/$/, '')}/api/anomalies`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const rows = Array.isArray(data) ? data : data?.data;
        if (Array.isArray(rows) && rows.length > 0) {
          setAnomalies(rows);
        }
      })
      .catch(() => {});
  }, []);

  const selectedAnomaly = useMemo(
    () => anomalies.find((a) => a.id === selectedAnomalyId) || null,
    [anomalies, selectedAnomalyId]
  );

  const triggerAnomalyFailure = (customCode = 'ERR_ANOMALY_AI') => {
    setAnomalyBannerFailed(true);
    console.warn('[ANOMALY FAILED]', customCode);
  };

  const openDetail = (anomalyId) => {
    setSelectedAnomalyId(anomalyId);
    setDecisionPopup(null);
    setAnomalyBannerFailed(false);
    setViewMode('detail');
  };

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRunAIAnalysis = async () => {
    if (!selectedAnomaly) return;
    setIsAnalyzingAI(true);
    setAnomalyBannerFailed(false);
    try {
      let analysisText = '';
      if (typeof requestAIAnomalyDetailAnalysis === 'function') {
        analysisText = await requestAIAnomalyDetailAnalysis(selectedAnomaly);
      }
      if (!analysisText) {
        analysisText = `Transaksi ${selectedAnomaly.nomorTransaksi} pada kategori "${selectedAnomaly.kategori}" memiliki selisih ${formatRupiah(
          selectedAnomaly.selisih || 0
        )}. Verifikasi bukti pembayaran dan otorisasi kasir (${selectedAnomaly.kasir}).`;
      }
      setAnomalies((prev) =>
        prev.map((item) =>
          item.id === selectedAnomaly.id ? { ...item, analisisAI: analysisText } : item
        )
      );
    } catch {
      triggerAnomalyFailure('ERR_ANOMALY_AI');
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const openDecisionPopup = (decisionType) => {
    if (!selectedAnomaly) return;
    setDecisionPopup({ type: decisionType });
  };

  const handleConfirmDecision = () => {
    if (!selectedAnomaly || !decisionPopup) return;
    const { type } = decisionPopup;
    const keputusanOwner = type === 'valid' ? 'Bukan Anomali' : 'Anomali Dikonfirmasi';

    setAnomalies((prev) =>
      prev.map((item) =>
        item.id === selectedAnomaly.id
          ? {
              ...item,
              status: 'Selesai',
              keputusanOwner,
            }
          : item
      )
    );

    setDecisionPopup(null);
  };

  const summaryCounts = useMemo(() => {
    const totalDetected = anomalies.length;
    const unreviewedCount = anomalies.filter((a) => a.status === 'Belum Ditinjau').length;
    const completedCount = anomalies.filter((a) => a.status === 'Selesai').length;
    return { totalDetected, unreviewedCount, completedCount };
  }, [anomalies]);

  const trendData = useMemo(() => {
    const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    const counts = Object.fromEntries(days.map((d) => [d, 0]));
    anomalies.forEach((a) => {
      const h = a.hari || 'Jum';
      counts[h] = (counts[h] || 0) + 1;
    });
    return days.map((hari) => ({ hari, jumlah: counts[hari] || 0 }));
  }, [anomalies]);

  const latestAnomalies = anomalies.slice(0, 3);

  const filteredList = useMemo(() => {
    return anomalies.filter((item) => {
      const matchSearch =
        (item.nomorTransaksi || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.kasir || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory =
        categoryFilter === 'Semua Kategori' || item.kategori === categoryFilter;
      const matchStatus = statusFilter === 'Semua Status' || item.status === statusFilter;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [anomalies, searchQuery, categoryFilter, statusFilter]);

  const getCategoryPill = (kategori) => {
    const matched = GROUP_SECTIONS.find(
      (sec) => sec.key === kategori || sec.title === kategori
    );
    return matched ? matched.pillStyle : 'bg-slate-100 text-slate-700';
  };

  const getStatusBadge = (status) => {
    if (status === 'Selesai') return 'bg-green-100 text-green-700';
    return 'bg-slate-100 text-slate-700';
  };

  if (viewMode === 'detail' && selectedAnomaly) {
    return (
      <div className="space-y-5">
        <nav className="flex items-center gap-2 text-xs font-semibold text-gray-500">
          <button
            type="button"
            onClick={() => setViewMode('overview')}
            className="hover:text-[#8C0000] transition cursor-pointer outline-none"
          >
            Deteksi Anomali
          </button>
          <span>&gt;</span>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="hover:text-[#8C0000] transition cursor-pointer outline-none"
          >
            Daftar Anomali
          </button>
          <span>&gt;</span>
          <span className="font-extrabold text-[#8C0000]">Detail</span>
        </nav>

        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Detail Anomali</h2>
        </div>

        <FailureBanner
          visible={anomalyBannerFailed}
          badge="ANALISIS GAGAL"
          code="ERR_ANOMALY_AI"
          title="Gagal Memuat Analisis Detail Anomali"
          message="Proses analisis AI tidak berhasil dijalankan. Silakan coba analisis ulang atau tinjau data transaksi secara manual."
          retryLabel="Analisis Ulang"
          onRetry={() => {
            setAnomalyBannerFailed(false);
            handleRunAIAnalysis();
          }}
          secondaryLabel="Kembali ke Daftar"
          onSecondary={() => {
            setAnomalyBannerFailed(false);
            setViewMode('list');
          }}
          onDismiss={() => setAnomalyBannerFailed(false)}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-3xl shadow-sm overflow-hidden">
            <div className="bg-red-50/70 px-6 py-4 flex items-center justify-between gap-3 border-b border-red-100/70">
              <div className="flex items-start gap-3">
                <AlertTriangle size={18} className="text-red-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">
                    {selectedAnomaly.kategori}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {selectedAnomaly.deskripsiSingkat}
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-gray-100 px-6 text-xs sm:text-sm">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Nomor Transaksi</span>
                <span className="font-semibold text-gray-700">
                  {selectedAnomaly.nomorTransaksi}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Tanggal &amp; Waktu</span>
                <span className="font-semibold text-gray-700">
                  {selectedAnomaly.tanggalWaktu}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Total Tagihan</span>
                <span className="font-semibold text-gray-700">
                  {formatRupiah(selectedAnomaly.totalTagihan)}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Nominal Diterima</span>
                <span
                  className={`font-bold ${
                    selectedAnomaly.selisih > 0 ? 'text-red-600' : 'text-gray-700'
                  }`}
                >
                  {formatRupiah(selectedAnomaly.nominalDiterima)}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Selisih</span>
                <span
                  className={`font-extrabold ${
                    selectedAnomaly.selisih > 0 ? 'text-red-600' : 'text-gray-700'
                  }`}
                >
                  {formatRupiah(selectedAnomaly.selisih)}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Metode Pembayaran</span>
                <span className="font-semibold text-gray-700">
                  {selectedAnomaly.metodePembayaran}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Kasir</span>
                <span className="font-semibold text-gray-700">{selectedAnomaly.kasir}</span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Status Pembayaran</span>
                <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-extrabold">
                  {selectedAnomaly.statusPembayaran}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Status Tinjauan</span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${getStatusBadge(
                    selectedAnomaly.status
                  )}`}
                >
                  {selectedAnomaly.status}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#FFFDF2] border border-[#F5E7A3] rounded-3xl p-6 flex flex-col justify-between min-h-[380px]">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Sparkles size={18} className="text-[#D97706] shrink-0" />
                <h3 className="text-base font-extrabold text-[#260000]">Analisis AI</h3>
              </div>

              {selectedAnomaly.analisisAI ? (
                <div className="bg-white/85 rounded-2xl p-4 text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {selectedAnomaly.analisisAI}
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Dapatkan penjelasan lengkap mengenai alasan transaksi ini ditandai sebagai anomali.
                </p>
              )}
            </div>

            <div className="pt-6 flex justify-center">
              <button
                type="button"
                onClick={handleRunAIAnalysis}
                disabled={isAnalyzingAI}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] disabled:opacity-60 text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer outline-none"
              >
                <Sparkles size={16} />
                <span>
                  {isAnalyzingAI
                    ? 'Menganalisis...'
                    : selectedAnomaly.analisisAI
                    ? 'Analisis Ulang dengan AI'
                    : 'Analisis dengan AI'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => openDecisionPopup('valid')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-xs sm:text-sm transition cursor-pointer outline-none"
          >
            <X size={15} />
            <span>Tandai Bukan Anomali</span>
          </button>

          <button
            type="button"
            onClick={() => openDecisionPopup('confirmed')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold text-xs sm:text-sm shadow-2xs transition cursor-pointer outline-none"
          >
            <Check size={15} />
            <span>Konfirmasi Anomali</span>
          </button>
        </div>

        {decisionPopup && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-extrabold text-[#260000]">
                    {decisionPopup.type === 'valid'
                      ? 'Tandai Bukan Anomali?'
                      : 'Konfirmasi Anomali?'}
                  </h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    {decisionPopup.type === 'valid' ? 'Transaksi ' : 'Konfirmasi transaksi '}
                    <span className="font-bold text-[#260000]">
                      {selectedAnomaly.nomorTransaksi}
                    </span>{' '}
                    {decisionPopup.type === 'valid'
                      ? 'akan ditandai sebagai bukan anomali dan statusnya menjadi Selesai.'
                      : 'sebagai anomali dan ubah statusnya menjadi Selesai?'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDecisionPopup(null)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer outline-none"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDecisionPopup(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#260000] font-bold text-xs sm:text-sm transition cursor-pointer outline-none"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDecision}
                  className={`px-4 py-2 rounded-xl text-white font-extrabold text-xs sm:text-sm transition cursor-pointer outline-none ${
                    decisionPopup.type === 'valid'
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      : 'bg-[#16A34A] hover:bg-[#15803D]'
                  }`}
                >
                  {decisionPopup.type === 'valid'
                    ? 'Ya, Tandai Bukan Anomali'
                    : 'Ya, Konfirmasi Anomali'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-1">
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className="hover:text-[#8C0000] cursor-pointer outline-none"
              >
                Deteksi Anomali
              </button>
              <span>&gt;</span>
              <span className="font-extrabold text-[#8C0000]">Daftar Anomali</span>
            </div>
            <h2 className="text-2xl font-extrabold text-[#260000]">Daftar Anomali</h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Transaksi yang terindikasi tidak biasa pada periode yang dipilih
            </p>
          </div>

          <CustomSelect
            value={period}
            onChange={setPeriod}
            options={PERIOD_OPTIONS}
            icon={Calendar}
            size="sm"
            menuAlign="right"
          />
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-4 top-3 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor transaksi..."
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-white rounded-xl border border-gray-200 text-[#260000] outline-none focus:border-[#8C0000]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="w-full sm:w-56">
              <CustomSelect
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={CATEGORY_FILTER_OPTIONS}
                menuAlign="right"
              />
            </div>

            <div className="w-full sm:w-44">
              <CustomSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                menuAlign="right"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {GROUP_SECTIONS.map((sec) => {
            const SectionIcon = sec.icon;
            const groupItems = filteredList.filter((item) => item.kategori === sec.key);
            if (categoryFilter !== 'Semua Kategori' && categoryFilter !== sec.key) {
              return null;
            }
            const isCollapsed = Boolean(collapsedGroups[sec.key]);

            return (
              <div
                key={sec.key}
                className="bg-white rounded-3xl shadow-sm p-5 sm:p-6 space-y-3"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(sec.key)}
                  className="w-full flex items-center justify-between text-left cursor-pointer outline-none"
                >
                  <div className="flex items-start gap-2.5">
                    <SectionIcon size={17} className={`${sec.iconColor} mt-0.5 shrink-0`} />
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">
                        {sec.title}
                      </h3>
                      <p className="text-xs font-semibold text-red-600 mt-0.5">
                        {groupItems.length} transaksi terdeteksi
                      </p>
                    </div>
                  </div>
                  {isCollapsed ? (
                    <ChevronDown size={18} className="text-gray-400" />
                  ) : (
                    <ChevronUp size={18} className="text-gray-400" />
                  )}
                </button>

                {!isCollapsed && (
                  <div className="divide-y divide-gray-100 pt-2">
                    {groupItems.length === 0 ? (
                      <p className="py-4 text-xs text-gray-400 font-semibold">
                        Tidak ada transaksi yang cocok dengan filter saat ini.
                      </p>
                    ) : (
                      groupItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => openDetail(item.id)}
                          className="py-3.5 grid grid-cols-1 sm:grid-cols-10 items-center gap-2 sm:gap-3 hover:bg-[#FBF8F8] px-2 rounded-xl transition cursor-pointer text-xs sm:text-sm"
                        >
                          <span className="sm:col-span-3 font-extrabold text-[#260000]">
                            {item.nomorTransaksi}
                          </span>
                          <span className="sm:col-span-3 text-xs text-gray-500">
                            {item.tanggalWaktu}
                          </span>
                          <span className="sm:col-span-2 font-extrabold text-[#260000]">
                            {formatRupiah(item.totalTagihan)}
                          </span>
                          <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                            <span
                              className={`px-3 py-1 rounded-full text-[11px] font-bold ${getStatusBadge(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                            <ChevronRight size={16} className="text-gray-400 shrink-0" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Deteksi Anomali</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Transaksi tidak biasa dapat otomatis, lengkapi dengan ringkasan AI
          </p>
        </div>

        <CustomSelect
          value={period}
          onChange={setPeriod}
          options={PERIOD_OPTIONS}
          icon={Calendar}
          size="sm"
          menuAlign="right"
        />
      </div>

      <FailureBanner
        visible={anomalyBannerFailed}
        badge="PERINGATAN ANOMALI"
        code="ERR_ANOMALY_DETECTED"
        title="Terdeteksi Pola Transaksi Tidak Wajar"
        message="Sistem menemukan indikasi transaksi di luar pola normal atau proses analisis gagal dimuat. Buka daftar anomali untuk memeriksa rinciannya."
        retryLabel="Tinjau Sekarang"
        onRetry={() => {
          setAnomalyBannerFailed(false);
          setViewMode('list');
        }}
        secondaryLabel="Lihat Daftar"
        onSecondary={() => {
          setAnomalyBannerFailed(false);
          setViewMode('list');
        }}
        onDismiss={() => setAnomalyBannerFailed(false)}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="text-red-600 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Anomali Terdeteksi</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.totalDetected}
          </p>
          <p className="text-xs text-gray-400">Periode {period}</p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-amber-500 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Belum Ditinjau</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.unreviewedCount}
          </p>
          <p className="text-xs text-gray-400">Menunggu pemeriksaan</p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} className="text-green-600 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Selesai Ditinjau</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.completedCount}
          </p>
          <p className="text-xs text-gray-400">Bulan ini</p>
        </div>
      </div>

      <div className="bg-[#FFFDF0] border border-[#F5EBB8] rounded-3xl px-5 py-4 flex items-start sm:items-center gap-3.5 shadow-2xs">
        <div className="w-10 h-10 rounded-2xl bg-[#FFF4C2] text-[#D97706] flex items-center justify-center shrink-0">
          <FileText size={20} />
        </div>
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">Ringkasan Deteksi</h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Dalam {period}, sistem menemukan {summaryCounts.totalDetected} transaksi yang
            terindikasi memiliki pola tidak biasa.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-start gap-2.5">
            <BarChart3 size={18} className="text-[#D97706] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">Tren Anomali</h3>
              <p className="text-xs text-gray-400">
                Jumlah transaksi yang terdeteksi tidak biasa per hari
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsTrendOpen(!isTrendOpen)}
            title={isTrendOpen ? 'Sembunyikan grafik' : 'Tampilkan grafik'}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer outline-none"
          >
            {isTrendOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>

        {isTrendOpen && (
          <div className="w-full h-52 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trendData}
                margin={{ top: 22, right: 12, left: -24, bottom: 0 }}
                barCategoryGap="38%"
              >
                <XAxis
                  dataKey="hari"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#6B7280', fontWeight: 600 }}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, 'dataMax + 1']}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#9CA3AF' }}
                />
                <Tooltip content={<CustomTrendTooltip />} cursor={{ fill: '#FBF8F8' }} />
                <Bar dataKey="jumlah" fill="#8C0000" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  <LabelList
                    dataKey="jumlah"
                    position="top"
                    fill="#260000"
                    fontSize={11}
                    fontWeight={800}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link2 size={17} className="text-[#D97706] shrink-0" />
            <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">Anomali Terbaru</h3>
          </div>

          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs transition cursor-pointer outline-none"
          >
            <span>Lihat Semua Anomali</span>
            <ArrowRight size={14} strokeWidth={2.5} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-gray-500 border-b border-gray-100">
                <th className="py-3 pr-3">Kategori</th>
                <th className="py-3 px-3">Nomor Transaksi</th>
                <th className="py-3 px-3">Waktu</th>
                <th className="py-3 px-3">Total</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-2 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {latestAnomalies.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => openDetail(row.id)}
                  className="hover:bg-[#FBF8F8] transition cursor-pointer"
                >
                  <td className="py-3.5 pr-3">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold ${getCategoryPill(
                        row.kategori
                      )}`}
                    >
                      {row.kategoriSingkat || row.kategori}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-extrabold text-[#260000]">
                    {row.nomorTransaksi}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-gray-500 whitespace-nowrap">
                    {row.tanggalWaktu}
                  </td>
                  <td className="py-3.5 px-3 font-extrabold text-[#260000] whitespace-nowrap">
                    {formatRupiah(row.totalTagihan)}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${getStatusBadge(
                        row.status
                      )}`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3.5 pl-2 text-right text-gray-400">
                    <ChevronRight size={16} className="inline" />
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