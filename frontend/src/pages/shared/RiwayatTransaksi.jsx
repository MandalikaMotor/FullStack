import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Calendar,
  Filter,
  Receipt,
  Wallet,
  Clock,
  FileText,
  X,
  QrCode,
  MessageCircle,
  Download,
  Printer,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import api, { getAuthToken } from '../../services/api';
import CustomSelect from '../../components/CustomSelect';
import CustomDatePicker from '../../components/CustomDatePicker';

const TRANSACTIONS_STORAGE_KEY = 'mandalika_transactions_v1';

const METHOD_FILTER_OPTIONS = [
  { label: 'Metode: Semua', value: 'Semua' },
  { label: 'Metode: QRIS', value: 'QRIS' },
  { label: 'Metode: Tunai', value: 'Tunai' },
  { label: 'Metode: Virtual Account', value: 'VA' },
];

const YEAR_FILTER_OPTIONS = ['2024', '2025', '2026', '2027'];

function printReceiptCopy(receipt) {
  if (!receipt || typeof window === 'undefined') return;

  const escapeHtml = (val) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const notaCode = receipt.fullId || receipt.id || '-';
  const subtotal = Number(receipt.total ?? receipt.subtotal ?? 0) || 0;
  const tunai = Number(receipt.tunaiDiterima ?? receipt.tunai ?? 0) || 0;
  const kembalian = Math.max(0, tunai - subtotal);

  const itemsHtml = (receipt.items || [])
    .map((item) => {
      const nama = item.deskripsi || item.nama || '-';
      const qty = Number(item.qty) || 1;
      const harga = Number(item.harga) || 0;
      return `
        <div class="item">
          <div class="item-name">${escapeHtml(nama)}</div>
          <div class="row muted">
            <span>${escapeHtml(qty)} x ${escapeHtml(formatRupiah(harga))}</span>
            <span>${escapeHtml(formatRupiah(qty * harga))}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const cashHtml =
    receipt.metode === 'Tunai' && receipt.status === 'Lunas'
      ? `
        <div class="row"><span>Tunai diterima</span><span>${escapeHtml(formatRupiah(tunai))}</span></div>
        <div class="row"><span>Kembalian</span><span>${escapeHtml(formatRupiah(kembalian))}</span></div>
      `
      : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(notaCode)}</title>
  <style>
    @page { size: 80mm auto; margin: 6mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #111;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      line-height: 1.45;
    }
    .receipt { width: 100%; max-width: 72mm; margin: 0 auto; }
    .center { text-align: center; }
    .title { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .muted { color: #555; font-size: 10px; }
    .hr { border-top: 1px dashed #666; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
    .item { margin: 5px 0; }
    .item-name { font-weight: 600; }
    .total { font-size: 12px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="title">Mandalika Motor</div>
      <div class="muted">Struk Pembayaran Servis</div>
      <div class="muted">No: ${escapeHtml(notaCode)}</div>
      <div class="muted">${escapeHtml(receipt.tanggal || '')}${receipt.waktu ? ` · ${escapeHtml(receipt.waktu)}` : ''}</div>
    </div>
    <div class="hr"></div>
    <div class="row"><span>Kasir</span><span>${escapeHtml(receipt.kasir || '-')}</span></div>
    <div class="row"><span>Pelanggan</span><span>${escapeHtml(receipt.pelanggan || 'Pelanggan Umum')}</span></div>
    <div class="row"><span>Kendaraan</span><span>${escapeHtml(receipt.kendaraan || 'Motor')}</span></div>
    <div class="row"><span>Metode</span><span>${escapeHtml(receipt.metode || 'Tunai')} · ${escapeHtml(receipt.status || 'Lunas')}</span></div>
    <div class="hr"></div>
    ${itemsHtml}
    <div class="hr"></div>
    <div class="row total"><span>TOTAL</span><span>${escapeHtml(formatRupiah(subtotal))}</span></div>
    ${cashHtml}
    <div class="hr"></div>
    <div class="center muted">Terima kasih telah servis di Mandalika Motor.</div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 300);
  };

  iframe.contentWindow.onafterprint = cleanup;
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    cleanup();
  }, 150);
}

function parseDateSafe(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toInputDateString(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeTransaction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id || raw.nota || raw.fullId || `TRX-${Date.now()}`;
  return {
    ...raw,
    id,
    fullId: raw.fullId || id,
    isoDate: raw.isoDate || raw.tanggalIso || toInputDateString(new Date()),
    tanggal: raw.tanggal || 'Hari Ini',
    waktu: raw.waktu || raw.createdAt || '-',
    pelanggan: raw.pelanggan || 'Pelanggan Umum',
    kendaraan: raw.kendaraan || 'Motor',
    metode: raw.metode || 'Tunai',
    total: Number(raw.total ?? raw.subtotal ?? 0) || 0,
    tunaiDiterima: Number(raw.tunaiDiterima ?? raw.tunai ?? 0) || 0,
    status: raw.status || 'Lunas',
    items: Array.isArray(raw.items) ? raw.items : [],
  };
}

function loadStoredTransactions() {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeTransaction).filter(Boolean);
  } catch {
    return [];
  }
}

export default function RiwayatTransaksi() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { role: 'kasir' };
    } catch {
      return { role: 'kasir' };
    }
  })();
  const isOwner = user.role === 'owner';

  const now = new Date();
  const todayStr = toInputDateString(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);

  const todayShort = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const dateFilterOptions = [
    { label: 'Tanggal: Semua', value: 'Semua' },
    { label: `Hari Ini (${todayShort})`, value: 'Hari Ini' },
    { label: 'Kemarin', value: 'Kemarin' },
    { label: 'Bulan Ini', value: 'Bulan Ini' },
    { label: 'Tahun Ini', value: 'Tahun Ini' },
    { label: 'Rentang Tanggal...', value: 'Rentang' },
  ];

  const [transactions, setTransactions] = useState(() => loadStoredTransactions());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [dateScope, setDateScope] = useState(isOwner ? 'Semua' : 'Hari Ini');

  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [selectedNota, setSelectedNota] = useState(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) setTransactions(loadStoredTransactions());
    };
    window.addEventListener('storage', refresh);
    window.addEventListener('transactions-updated', refresh);

    if (getAuthToken()) {
      api
        .get('/transactions')
        .then((res) => {
          if (!active) return;
          const rows = Array.isArray(res.data) ? res.data : res.data?.data;
          if (Array.isArray(rows)) {
            const normalized = rows.map(normalizeTransaction).filter(Boolean);
            localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(normalized));
            setTransactions(normalized);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.removeEventListener('storage', refresh);
      window.removeEventListener('transactions-updated', refresh);
    };
  }, []);

  const getTrxDateObj = (trx) => {
    if (trx?.isoDate) return parseDateSafe(trx.isoDate);
    if (trx?.tanggalIso) return parseDateSafe(trx.tanggalIso);
    if (trx?.tanggal === 'Hari Ini') return now;
    if (trx?.tanggal === 'Kemarin') return yesterdayDate;
    return parseDateSafe(trx?.tanggal);
  };

  const isSameCalendarDay = (d1, d2) => {
    if (!d1 || !d2) return false;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((trx) => {
      const trxDate = getTrxDateObj(trx);

      if (!isOwner) {
        if (trx?.tanggal !== 'Hari Ini' && (!trxDate || !isSameCalendarDay(trxDate, now))) {
          return false;
        }
      } else if (dateScope !== 'Semua') {
        if (dateScope === 'Hari Ini') {
          const isToday =
            trx?.tanggal === 'Hari Ini' || (trxDate && isSameCalendarDay(trxDate, now));
          if (!isToday) return false;
        } else if (dateScope === 'Kemarin') {
          const isYesterday =
            trx?.tanggal === 'Kemarin' || (trxDate && isSameCalendarDay(trxDate, yesterdayDate));
          if (!isYesterday) return false;
        } else if (dateScope === 'Bulan Ini') {
          if (!trxDate) return false;
          const [yStr, mStr] = selectedMonth.split('-');
          if (
            trxDate.getFullYear() !== Number(yStr) ||
            trxDate.getMonth() + 1 !== Number(mStr)
          ) {
            return false;
          }
        } else if (dateScope === 'Tahun Ini') {
          if (!trxDate || trxDate.getFullYear() !== Number(selectedYear)) {
            return false;
          }
        } else if (dateScope === 'Rentang') {
          if (!trxDate) return false;
          const trxKey = toInputDateString(trxDate);
          if (startDate && trxKey < startDate) return false;
          if (endDate && trxKey > endDate) return false;
        }
      }

      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        (trx.id || '').toLowerCase().includes(q) ||
        (trx.fullId || '').toLowerCase().includes(q) ||
        (trx.pelanggan || '').toLowerCase().includes(q) ||
        (trx.kendaraan || '').toLowerCase().includes(q);

      const matchStatus = statusFilter === 'Semua' || trx.status === statusFilter;
      const matchMethod =
        methodFilter === 'Semua' ||
        (trx.metode || '').toLowerCase().includes(methodFilter.toLowerCase());

      return matchSearch && matchStatus && matchMethod;
    });
  }, [
    transactions,
    isOwner,
    dateScope,
    selectedMonth,
    selectedYear,
    startDate,
    endDate,
    search,
    statusFilter,
    methodFilter,
  ]);

  const todayTransactions = transactions.filter((t) => {
    const d = getTrxDateObj(t);
    return t?.tanggal === 'Hari Ini' || (d && isSameCalendarDay(d, now));
  });

  const todayRevenue = todayTransactions
    .filter((t) => t.status === 'Lunas')
    .reduce((sum, t) => sum + (Number(t.total) || 0), 0);

  const waitingPaymentCount = transactions.filter((t) => t.status === 'Menunggu').length;

  const hasActiveFilter =
    search.trim() !== '' ||
    statusFilter !== 'Semua' ||
    methodFilter !== 'Semua' ||
    (isOwner && dateScope !== 'Semua');

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('Semua');
    setMethodFilter('Semua');
    setDateScope(isOwner ? 'Semua' : 'Hari Ini');
    setStartDate(todayStr);
    setEndDate(todayStr);
    setSelectedMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    setSelectedYear(String(now.getFullYear()));
  };

  const handleShareWhatsApp = (nota) => {
    const notaCode = nota.fullId || nota.id;
    const pesan = `Halo ${nota.pelanggan}, berikut rincian nota servis Anda di *Mandalika Motor* (${notaCode}):\nKendaraan: ${nota.kendaraan}\nTotal: *${formatRupiah(nota.total)}*\nStatus: *${(nota.status || '').toUpperCase()}*\nTerima kasih sudah servis!`;
    window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Riwayat Transaksi</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Semua nota — klik ikon nota untuk melihat invoice digital
        </p>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nota, pelanggan, plat"
                className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm bg-white border border-gray-200 rounded-full focus:border-[#8C0000] outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['Semua', 'Lunas', 'Menunggu', 'Dibatalkan'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#260000] text-white'
                      : 'bg-white text-[#260000] border border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner ? (
              <CustomSelect
                value={dateScope}
                onChange={setDateScope}
                options={dateFilterOptions}
                icon={Calendar}
                size="sm"
                menuAlign="right"
              />
            ) : (
              <div
                title="Kasir hanya dapat melihat transaksi hari ini"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-extrabold text-[#260000]"
              >
                <Calendar size={15} className="text-[#8C0000]" />
                <span>{todayShort}</span>
                <Lock size={12} className="text-gray-400" />
              </div>
            )}

            <CustomSelect
              value={methodFilter}
              onChange={setMethodFilter}
              options={METHOD_FILTER_OPTIONS}
              icon={Filter}
              size="sm"
              menuAlign="right"
            />

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFE100]/30 hover:bg-[#FFE100]/50 text-[#260000] text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw size={13} className="text-[#8C0000]" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {isOwner &&
          (dateScope === 'Rentang' ||
            dateScope === 'Bulan Ini' ||
            dateScope === 'Tahun Ini') && (
            <div className="bg-white border border-[#260000]/12 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3 text-xs">
              {dateScope === 'Rentang' && (
                <>
                  <div className="flex items-center gap-2 font-semibold text-[#260000]">
                    <span>Dari Tanggal:</span>
                    <CustomDatePicker
                      mode="date"
                      value={startDate}
                      maxDate={endDate || undefined}
                      onChange={setStartDate}
                      size="sm"
                    />
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-[#260000]">
                    <span>Sampai Tanggal:</span>
                    <CustomDatePicker
                      mode="date"
                      value={endDate}
                      minDate={startDate || undefined}
                      onChange={setEndDate}
                      size="sm"
                    />
                  </div>
                </>
              )}

              {dateScope === 'Bulan Ini' && (
                <div className="flex items-center gap-2 font-semibold text-[#260000]">
                  <span>Pilih Bulan &amp; Tahun:</span>
                  <CustomDatePicker
                    mode="month"
                    value={selectedMonth}
                    onChange={setSelectedMonth}
                    size="sm"
                  />
                </div>
              )}

              {dateScope === 'Tahun Ini' && (
                <div className="flex items-center gap-2 font-semibold text-[#260000]">
                  <span>Tahun:</span>
                  <div className="w-28">
                    <CustomSelect
                      value={selectedYear}
                      onChange={setSelectedYear}
                      options={YEAR_FILTER_OPTIONS}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Receipt size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Total transaksi hari ini</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">
              {todayTransactions.length}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Pendapatan hari ini</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">
              {formatRupiah(todayRevenue)}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Menunggu pembayaran</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{waitingPaymentCount}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 sm:p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                <th className="py-3 pr-3">No. Nota</th>
                <th className="py-3 px-3">Waktu</th>
                <th className="py-3 px-3">Pelanggan / Kendaraan</th>
                <th className="py-3 px-3">Metode</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 pl-3 text-right">Nota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-gray-400 font-semibold">
                    {hasActiveFilter
                      ? 'Tidak ada transaksi yang cocok dengan filter yang dipilih.'
                      : 'Belum ada riwayat transaksi.'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((trx) => (
                  <tr
                    key={trx.id}
                    onClick={() => setSelectedNota(trx)}
                    className="group hover:bg-[#FFFDF2] transition cursor-pointer"
                  >
                    <td className="py-3.5 pr-3 font-extrabold text-[#8C0000] whitespace-nowrap">
                      {trx.id}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-gray-500 whitespace-nowrap">
                      {trx.waktu || '-'}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-bold text-[#260000]">{trx.pelanggan}</p>
                      <p className="text-[11px] text-gray-400">{trx.kendaraan}</p>
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#260000]">{trx.metode}</td>
                    <td className="py-3.5 px-3 text-right font-extrabold text-[#260000] whitespace-nowrap">
                      {formatRupiah(trx.total)}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-block px-3.5 py-1 rounded-full text-[11px] font-extrabold ${
                          trx.status === 'Lunas'
                            ? 'bg-green-100 text-green-700'
                            : trx.status === 'Menunggu'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {trx.status}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNota(trx);
                          }}
                          className="w-8 h-8 rounded-xl bg-[#F5F1F1] group-hover:bg-[#FFE100] text-[#8C0000] group-hover:text-[#260000] inline-flex items-center justify-center transition cursor-pointer"
                          title="Lihat Nota Digital"
                        >
                          <FileText size={15} />
                        </button>
                        <span className="hidden sm:inline-block opacity-0 group-hover:opacity-100 transition px-2.5 py-1 rounded-lg bg-[#260000] text-white text-[11px] font-bold">
                          Lihat nota
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
          <span>Menampilkan {filteredTransactions.length} transaksi</span>
          <div className="flex items-center gap-1">
            <span className="w-7 h-7 rounded-lg bg-[#260000] text-white font-bold flex items-center justify-center">
              1
            </span>
          </div>
        </div>
      </div>

      {selectedNota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden my-auto">
            <div className="bg-[#8C0000] text-white p-5 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFE100] text-[#8C0000] font-black text-xl flex items-center justify-center shrink-0">
                  M
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Mandalika Motor</h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">Bengkel Motor Terbaik</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-[#FFE100] uppercase">Nota Digital</p>
                  <p className="text-xs font-extrabold">{selectedNota.fullId || selectedNota.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNota(null)}
                  className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-y-3 gap-x-4">
                <div>
                  <p className="text-[11px] text-gray-400">Tanggal</p>
                  <p className="font-bold text-[#260000] mt-0.5">
                    {selectedNota.tanggal || todayShort} · {selectedNota.waktu || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Pelanggan</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.pelanggan}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Kasir</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.kasir || '-'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Kendaraan</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.kendaraan}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] text-gray-400">Metode Pembayaran</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.metode}</p>
                </div>
              </div>

              <div className="border border-gray-100 rounded-2xl overflow-hidden">
                <div className="grid grid-cols-12 bg-[#F5F1F1] px-3.5 py-2 text-[10px] font-extrabold text-[#8C0000] uppercase">
                  <span className="col-span-6">Deskripsi</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-2 text-right">Harga</span>
                  <span className="col-span-2 text-right">Jumlah</span>
                </div>
                <div className="divide-y divide-gray-100 px-3.5">
                  {(selectedNota.items || []).map((item, idx) => {
                    const desc = item.deskripsi || item.nama || '-';
                    return (
                      <div key={idx} className="grid grid-cols-12 py-2.5 items-center">
                        <span className="col-span-6 font-bold text-[#260000] pr-1">{desc}</span>
                        <span className="col-span-2 text-center text-gray-500">{item.qty}</span>
                        <span className="col-span-2 text-right text-gray-500">
                          {formatRupiah(item.harga)}
                        </span>
                        <span className="col-span-2 text-right font-extrabold text-[#260000]">
                          {formatRupiah(item.harga * item.qty)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div
                  className={`px-4 py-1.5 rounded-xl border-2 font-black text-base tracking-wider uppercase -rotate-6 select-none ${
                    selectedNota.status === 'Lunas'
                      ? 'border-[#16D629] text-[#16D629]'
                      : selectedNota.status === 'Menunggu'
                      ? 'border-amber-500 text-amber-600'
                      : 'border-red-600 text-red-600'
                  }`}
                >
                  {selectedNota.status}
                </div>

                <div className="flex-1 space-y-1.5 text-right">
                  <div className="flex justify-between text-gray-500 pl-6">
                    <span>Subtotal</span>
                    <span className="font-bold text-[#260000]">
                      {formatRupiah(selectedNota.total)}
                    </span>
                  </div>

                  <div className="bg-[#260000] text-white px-4 py-2.5 rounded-2xl flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-300 uppercase">Total</span>
                    <span className="text-lg font-black text-[#FFE100]">
                      {formatRupiah(selectedNota.total)}
                    </span>
                  </div>

                  {selectedNota.metode === 'Tunai' && selectedNota.status === 'Lunas' && (
                    <>
                      <div className="flex justify-between text-gray-500 pl-6 pt-0.5">
                        <span>Tunai diterima</span>
                        <span className="font-bold text-[#260000]">
                          {formatRupiah(selectedNota.tunaiDiterima || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-500 pl-6">
                        <span>Kembalian</span>
                        <span className="font-bold text-[#260000]">
                          {formatRupiah(
                            Math.max(0, (selectedNota.tunaiDiterima || 0) - selectedNota.total)
                          )}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-dashed border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl border border-gray-200 bg-white text-[#260000]">
                    <QrCode size={26} />
                  </div>
                  <div>
                    <p className="font-bold text-[#260000]">Scan untuk verifikasi nota</p>
                    <p className="text-[10px] text-gray-400">
                      mandalika.id/nota/
                      {(selectedNota.fullId || selectedNota.id).replace('#', '')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-[#8C0000]">Terima kasih sudah servis!</p>
                  <p className="text-[10px] text-gray-400">Simpan nota sebagai bukti servis.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
<button
                  type="button"
                  onClick={() => printReceiptCopy(selectedNota)}
                  className="py-2.5 rounded-full border-2 border-[#8C0000] text-[#8C0000] hover:bg-[#8C0000] hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Download size={15} />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => printReceiptCopy(selectedNota)}
                  className="py-2.5 rounded-full border-2 border-[#8C0000] text-[#8C0000] hover:bg-[#8C0000] hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Printer size={15} />
                  <span>Cetak</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}