import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  Star,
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
  RotateCcw,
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
import {
  getAnomalies,
  requestAnomalyAnalysis,
  reviewAnomaly,
} from '../../services/anomalyService';
import { formatRupiah } from '../../utils/formatRupiah';
import CustomSelect from '../../components/CustomSelect';

const PAYMENT_LABELS = {
  cash: 'Tunai',
  qris: 'QRIS',
  virtual_account: 'Virtual Account',
};

function mapAnomaly(row) {
  const expected = row.expected_amount;
  const received = row.received_amount;

  const selisih =
    expected != null && received != null
      ? Math.abs(expected - received)
      : null;

  const mismatch = selisih !== null && selisih > 0;

  const factors = Array.isArray(row.trigger_factors)
    ? row.trigger_factors
    : [];

  const reviewNote =
    row.review_status === 'valid'
      ? 'Ditandai bukan anomali oleh Owner.'
      : row.review_status === 'confirmed'
        ? 'Dikonfirmasi sebagai anomali oleh Owner.'
        : '';

  return {
    id: row.id,
    nomorTransaksi: row.invoice_number,
    kategori: mismatch
      ? 'Ketidaksesuaian Nominal'
      : 'Pola Transaksi Tidak Biasa',
    kategoriSingkat: mismatch ? 'Nominal' : 'Pola',
    deskripsiSingkat: factors.length
      ? factors.join('. ')
      : `Skor anomali ${row.score} melebihi ambang ${row.threshold}. Faktor spesifik belum tersedia.`,
    prioritas: row.flag_rugi || mismatch
      ? 'Tinggi'
      : 'Sedang',
    status: row.review_status === 'pending'
      ? 'Belum Ditinjau'
      : 'Selesai',
    tanggalWaktu: new Date(row.transaction_date)
      .toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        timeStyle: 'short',
      }) + ' WIB',
    totalTagihan: row.total_amount,
    nominalDiterima: received,
    selisih,
    metodePembayaran:
      PAYMENT_LABELS[row.payment_method] || row.payment_method,
    kasir: row.cashier_name || '-',
    statusPembayaran: row.payment_status === 'paid'
      ? 'Lunas'
      : row.payment_status,
    analisisAI: [row.explanation, reviewNote]
      .filter(Boolean).join('\n\n'),
  };
}

const PERIOD_OPTIONS = ['7 hari terakhir', '14 hari terakhir', '30 hari terakhir'];
const CATEGORY_FILTER_OPTIONS = [
  'Semua Kategori',
  'Ketidaksesuaian Nominal',
  'Notifikasi Pembayaran Berulang',
  'Pola Transaksi Tidak Biasa',
];
const PRIORITY_FILTER_OPTIONS = ['Semua Prioritas', 'Tinggi', 'Sedang', 'Rendah'];
const STATUS_FILTER_OPTIONS = ['Semua Status', 'Belum Ditinjau', 'Selesai'];

const GROUP_SECTIONS = [
  {
    key: 'Ketidaksesuaian Nominal',
    title: 'Ketidaksesuaian Nominal',
    icon: AlertTriangle,
    iconColor: 'text-red-600',
  },
  {
    key: 'Notifikasi Pembayaran Berulang',
    title: 'Notifikasi Pembayaran Berulang',
    icon: RotateCcw,
    iconColor: 'text-amber-600',
  },
  {
    key: 'Pola Transaksi Tidak Biasa',
    title: 'Pola Transaksi Tidak Biasa',
    icon: BarChart3,
    iconColor: 'text-slate-700',
  },
];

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
  const [anomalies, setAnomalies] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [analyzedTransactions, setAnalyzedTransactions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  // View mode: 'overview' | 'list' | 'detail'
  const [viewMode, setViewMode] = useState('overview');
  const [selectedAnomalyId, setSelectedAnomalyId] = useState(null);

  // Filter & state tampilan
  const [period, setPeriod] = useState('7 hari terakhir');
  const [isTrendOpen, setIsTrendOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua Kategori');
  const [priorityFilter, setPriorityFilter] = useState('Semua Prioritas');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAnomalies() {
      setLoading(true);
      setError('');

      try {
        const data = await getAnomalies(parseInt(period, 10));

        if (!active) return;

        setAnomalies(data.anomalies.map(mapAnomaly));
        setTotalTransactions(data.summary.total_transactions);
        setAnalyzedTransactions(data.summary.analyzed_transactions);

        setTrendData(
          data.trend.map((row) => ({
            hari: row.date.slice(5),
            jumlah: Number(row.total),
          }))
        );
      } catch (err) {
        if (!active) return;

        setAnomalies([]);
        setTrendData([]);
        setError(
          err.response?.data?.message ||
          'Gagal mengambil data anomali'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAnomalies();

    return () => {
      active = false;
    };
  }, [period]);

  const selectedAnomaly = useMemo(
    () => anomalies.find((a) => a.id === selectedAnomalyId) || null,
    [anomalies, selectedAnomalyId]
  );

  const openDetail = (anomalyId) => {
    setSelectedAnomalyId(anomalyId);
    setViewMode('detail');
  };

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRunAIAnalysis = async () => {
    if (!selectedAnomaly || isAnalyzingAI) return;

    const anomalyId = selectedAnomaly.id;
    setIsAnalyzingAI(true);

    try {
      const analysis = await requestAnomalyAnalysis(anomalyId);

      const analysisText =
        typeof analysis === 'string'
          ? analysis
          : analysis?.penjelasan ||
            analysis?.explanation ||
            analysis?.fallback_message;

      if (
        typeof analysisText !== 'string' ||
        !analysisText.trim()
      ) {
        throw new Error('Penjelasan AI belum tersedia');
      }

      setAnomalies((prev) =>
        prev.map((item) =>
          item.id === anomalyId
            ? { ...item, analisisAI: analysisText }
            : item
        )
      );
    } catch (err) {
      window.alert(
        err.response?.data?.message ||
        err.message ||
        'Gagal mendapatkan analisis AI'
      );
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const handleMarkDecision = async (decisionType) => {
    if (
      !selectedAnomaly ||
      isReviewing ||
      selectedAnomaly.status === 'Selesai'
    ) return;

    const anomalyId = selectedAnomaly.id;
    setIsReviewing(true);

    try {
      await reviewAnomaly(anomalyId, decisionType);

      const note =
        decisionType === 'valid'
          ? 'Ditandai sebagai bukan anomali oleh Owner.'
          : 'Dikonfirmasi sebagai anomali oleh Owner.';

      setAnomalies((prev) =>
        prev.map((item) =>
          item.id === anomalyId
            ? {
                ...item,
                status: 'Selesai',
                analisisAI: [item.analisisAI, note]
                  .filter(Boolean).join('\n\n'),
              }
            : item
        )
      );
    } catch (err) {
      window.alert(
        err.response?.data?.message ||
        'Gagal menyimpan hasil pemeriksaan'
      );
    } finally {
      setIsReviewing(false);
    }
  };

const summaryCounts = useMemo(() => {
    const totalDetected = anomalies.length;
    const unreviewedCount = anomalies.filter((a) => a.status === 'Belum Ditinjau').length;
    const highPriorityCount = anomalies.filter((a) => a.prioritas === 'Tinggi').length;
    const completedCount = anomalies.filter((a) => a.status === 'Selesai').length;

    const nominalCount = anomalies.filter((a) => a.kategori === 'Ketidaksesuaian Nominal').length;
    const repeatedNotifCount = anomalies.filter(
      (a) => a.kategori === 'Notifikasi Pembayaran Berulang'
    ).length;
    const unusualPatternCount = anomalies.filter(
      (a) => a.kategori === 'Pola Transaksi Tidak Biasa'
    ).length;

    return {
      totalDetected,
      unreviewedCount,
      highPriorityCount,
      completedCount,
      nominalCount,
      repeatedNotifCount,
      unusualPatternCount,
    };
  }, [anomalies]);

  
  const latestAnomalies = anomalies.slice(0, 3);

  const filteredList = useMemo(() => {
    return anomalies.filter((item) => {
      const matchSearch =
        item.nomorTransaksi.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.kasir.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory =
        categoryFilter === 'Semua Kategori' || item.kategori === categoryFilter;
      const matchPriority =
        priorityFilter === 'Semua Prioritas' || item.prioritas === priorityFilter;
      const matchStatus =
        statusFilter === 'Semua Status' || item.status === statusFilter;
      return matchSearch && matchCategory && matchPriority && matchStatus;
    });
  }, [anomalies, searchQuery, categoryFilter, priorityFilter, statusFilter]);

  const getCategoryPill = (kategoriSingkat) => {
    if (kategoriSingkat === 'Nominal') return 'bg-red-100 text-red-700';
    if (kategoriSingkat === 'Pembayaran') return 'bg-amber-100 text-amber-800';
    return 'bg-slate-100 text-slate-700';
  };

  const getPriorityBadge = (prioritas) => {
    if (prioritas === 'Tinggi') return 'bg-red-100 text-red-700';
    if (prioritas === 'Sedang') return 'bg-amber-100 text-amber-800';
    return 'bg-slate-100 text-slate-700';
  };

  const getStatusBadge = (status) => {
    if (status === 'Selesai') return 'bg-green-100 text-green-700';
    return 'bg-slate-100 text-slate-700';
  };

  // =========================================================================
  // TAMPILAN 3: DETAIL ANOMALI + ANALISIS AI
  // =========================================================================
  if (loading) {
    return (
      <p className="text-sm text-gray-500">
        Memuat data anomali...
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-red-600">
        {error}
      </p>
    );
  }

  if (viewMode === 'detail' && selectedAnomaly) {
    return (
      <div className="space-y-5">
        {/* Breadcrumb */}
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

        {/* Grid 2 Kolom: Informasi Transaksi (Kiri) + Analisis AI (Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* KARTU KIRI: DETAIL TRANSAKSI */}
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

              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${getPriorityBadge(
                  selectedAnomaly.prioritas
                )}`}
              >
                Prioritas: {selectedAnomaly.prioritas}
              </span>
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
                  {selectedAnomaly.nominalDiterima == null ? 'Tidak tersedia' : formatRupiah(selectedAnomaly.nominalDiterima)}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="font-bold text-[#260000]">Selisih</span>
                <span
                  className={`font-extrabold ${
                    selectedAnomaly.selisih > 0 ? 'text-red-600' : 'text-gray-700'
                  }`}
                >
                  {selectedAnomaly.selisih == null ? 'Tidak tersedia' : formatRupiah(selectedAnomaly.selisih)}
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

          {/* KARTU KANAN: ANALISIS AI */}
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

        {/* BAR AKSI BAWAH */}
        <div className="bg-white rounded-3xl shadow-sm px-6 py-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => handleMarkDecision('valid')}
            disabled={isReviewing || selectedAnomaly.status === 'Selesai'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#260000] font-bold text-xs sm:text-sm transition cursor-pointer outline-none"
          >
            <X size={15} />
            <span>Tandai Bukan Anomali</span>
          </button>

          <button
            type="button"
            onClick={() => handleMarkDecision('confirmed')}
            disabled={isReviewing || selectedAnomaly.status === 'Selesai'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-xs sm:text-sm transition cursor-pointer outline-none"
          >
            <Check size={15} />
            <span>Konfirmasi Anomali</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TAMPILAN 2: DAFTAR ANOMALI (FILTER & KELOMPOK KATEGORI)
  // =========================================================================
  if (viewMode === 'list') {
    return (
      <div className="space-y-5">
        {/* Header & Filter Periode */}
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

          <div className="w-full sm:w-44">
            <CustomSelect
              value={period}
              onChange={setPeriod}
              options={PERIOD_OPTIONS}
              buttonClassName="bg-white border border-gray-200 rounded-xl shadow-2xs"
            />
          </div>
        </div>

        {/* Bar Pencarian & Filter */}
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
            <div className="w-full sm:w-44">
              <CustomSelect
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={CATEGORY_FILTER_OPTIONS}
                buttonClassName="bg-white border border-gray-200 rounded-xl"
              />
            </div>

            <div className="w-full sm:w-40">
              <CustomSelect
                value={priorityFilter}
                onChange={setPriorityFilter}
                options={PRIORITY_FILTER_OPTIONS}
                buttonClassName="bg-white border border-gray-200 rounded-xl"
              />
            </div>

            <div className="w-full sm:w-36">
              <CustomSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                buttonClassName="bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Kelompok Kategori */}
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
                          className="py-3.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-3 hover:bg-[#FBF8F8] px-2 rounded-xl transition cursor-pointer text-xs sm:text-sm"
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
                          <div className="sm:col-span-2 flex sm:justify-center">
                            <span
                              className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${getPriorityBadge(
                                item.prioritas
                              )}`}
                            >
                              {item.prioritas}
                            </span>
                          </div>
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

  // =========================================================================
  // TAMPILAN 1: RINGKASAN DETEKSI ANOMALI (UTAMA)
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Header Judul + Pemilih Periode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Deteksi Anomali</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Transaksi tidak biasa terdeteksi otomatis, lengkapi dengan ringkasan AI
          </p>
        </div>

        <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-bold text-[#260000] shadow-2xs self-start sm:self-auto">
          <Calendar size={15} className="text-gray-500" />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="bg-transparent font-bold text-[#260000] outline-none cursor-pointer"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 KARTU METRIK ATAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="text-red-600 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Anomali Terdeteksi</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.totalDetected}
          </p>
          <p className="text-xs text-gray-400">{analyzedTransactions} dari {totalTransactions} transaksi lunas dianalisis</p>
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
            <Star size={15} className="text-red-600 fill-red-600 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Prioritas Tinggi</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.highPriorityCount}
          </p>
          <p className="text-xs text-red-500 font-medium">Perlu perhatian</p>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} className="text-green-600 shrink-0" />
            <span className="text-xs font-extrabold text-[#260000]">Selesai Ditinjau</span>
          </div>
          <p className="text-3xl font-black text-[#260000] leading-none">
            {summaryCounts.completedCount}
          </p>
          <p className="text-xs text-gray-400">{period}</p>
        </div>
      </div>

      {/* BANNER RINGKASAN DETEKSI (KREM LEMBUT) */}
      <div className="bg-[#FFFDF0] border border-[#F5EBB8] rounded-3xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF4C2] text-[#D97706] flex items-center justify-center shrink-0">
            <FileText size={20} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#260000]">
              Ringkasan Deteksi
            </h3>
            <p className="text-xs text-gray-600 mt-0.5">
              Dalam {period}, sistem menemukan {summaryCounts.totalDetected} transaksi yang
              terindikasi memiliki pola tidak biasa.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-1.5 text-xs lg:min-w-[330px]">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#260000] font-semibold">
              <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
              <span>Ketidaksesuaian Nominal</span>
            </span>
            <span className="font-black text-[#260000]">{summaryCounts.nominalCount}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#260000] font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>Notifikasi Berulang</span>
            </span>
            <span className="font-black text-[#260000]">Belum tersedia</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#260000] font-semibold">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
              <span>Pola Transaksi Tidak Biasa</span>
            </span>
            <span className="font-black text-[#260000]">
              {summaryCounts.unusualPatternCount}
            </span>
          </div>
        </div>
      </div>

      {/* GRAFIK BATANG TREN ANOMALI */}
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
                  domain={[0, 'auto']}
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

      {/* TABEL ANOMALI TERBARU */}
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
                        row.kategoriSingkat
                      )}`}
                    >
                      {row.kategoriSingkat}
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