import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import {
  loadTransactionHistory,
  loadTransactionNota,
} from '../../services/historyService';



export default function RiwayatTransaksi() {
  const user = JSON.parse(localStorage.getItem('user')) || {
    name: 'Bocil Kematian',
    role: 'kasir',
  };
  const isOwner = user.role === 'owner';

  const todayShort = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [dateScope, setDateScope] = useState(isOwner ? 'Semua' : 'Hari Ini');
  const [selectedNota, setSelectedNota] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      try {
        const data = await loadTransactionHistory();

        if (active) {
          setTransactions(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            'Gagal memuat riwayat transaksi'
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadHistory();

    return () => {
      active = false;
    };
  }, []);

  const handleOpenNota = async (trx) => {
    try {
      const nota = await loadTransactionNota(trx.databaseId);
      setSelectedNota(nota);
    } catch (err) {
      alert(
        err.response?.data?.message ||
        'Gagal mengambil detail nota'
      );
    }
  };

  // Filter daftar transaksi (Kasir hanya melihat transaksi Hari Ini)
  const filteredTransactions = transactions.filter((trx) => {
    if (!isOwner && trx.tanggal !== 'Hari Ini') return false;
    if (isOwner && dateScope !== 'Semua' && trx.tanggal !== dateScope) return false;

    const matchSearch =
      trx.id.toLowerCase().includes(search.toLowerCase()) ||
      trx.pelanggan.toLowerCase().includes(search.toLowerCase()) ||
      trx.kendaraan.toLowerCase().includes(search.toLowerCase());

    const matchStatus = statusFilter === 'Semua' || trx.status === statusFilter;
    const matchMethod =
      methodFilter === 'Semua' || trx.metode.toLowerCase().includes(methodFilter.toLowerCase());

    return matchSearch && matchStatus && matchMethod;
  });

  const todayTransactions = transactions.filter(
    (trx) => trx.tanggal === 'Hari Ini'
  );

  const todayRevenue = todayTransactions
    .filter((trx) => trx.status === 'Lunas')
    .reduce((sum, trx) => sum + trx.total, 0);

  const pendingCount = transactions.filter(
    (trx) =>
      trx.status === 'Menunggu' &&
      (isOwner || trx.tanggal === 'Hari Ini')
  ).length;

  const handleShareWhatsApp = (nota) => {
    const pesan = `Halo ${nota.pelanggan}, berikut rincian nota servis Anda di *Mandalika Motor* (${nota.fullId}):\nKendaraan: ${nota.kendaraan}\nTotal: *${formatRupiah(nota.total)}*\nStatus: *${nota.status.toUpperCase()}*\nTerima kasih sudah servis!`;
    window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      {/* Header Judul */}
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Riwayat Transaksi</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Semua nota — klik ikon nota untuk melihat invoice digital
        </p>
      </div>

      {/* Bar Pencarian, Filter Status, Tanggal & Metode */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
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

          {/* Filter Pills Status */}
          <div className="flex flex-wrap gap-1.5">
            {['Semua', 'Lunas', 'Menunggu', 'Dibatalkan', 'Gagal'].map((st) => (
              <button
                key={st}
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

        {/* Filter Tanggal & Metode */}
        <div className="flex flex-wrap items-center gap-2">
          {isOwner ? (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-gray-200 text-xs font-bold text-[#260000]">
              <Calendar size={15} className="text-[#8C0000]" />
              <select
                value={dateScope}
                onChange={(e) => setDateScope(e.target.value)}
                className="bg-transparent outline-none cursor-pointer"
              >
                <option value="Semua">Semua Tanggal</option>
                <option value="Hari Ini">Hari Ini ({todayShort})</option>
                <option value="Kemarin">Kemarin</option>
              </select>
            </div>
          ) : (
            <div
              title="Kasir hanya dapat melihat transaksi hari ini"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-gray-200 text-xs font-bold text-[#260000]"
            >
              <Calendar size={15} className="text-[#8C0000]" />
              <span>{todayShort}</span>
              <Lock size={12} className="text-gray-400" />
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-gray-200 text-xs font-bold text-[#260000]">
            <Filter size={14} className="text-[#8C0000]" />
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="bg-transparent outline-none cursor-pointer"
            >
              <option value="Semua">Semua Metode</option>
              <option value="QRIS">QRIS</option>
              <option value="Tunai">Tunai</option>
              <option value="VA">Virtual Account</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3 KARTU RINGKASAN ATAS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Receipt size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Total transaksi hari ini</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{isLoading || error ? '-' : todayTransactions.length}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Pendapatan hari ini</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{isLoading || error ? '-' : formatRupiah(todayRevenue)}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Menunggu pembayaran</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{isLoading || error ? '-' : pendingCount}</p>
          </div>
        </div>
      </div>

      {isLoading && (
        <p className="text-sm text-gray-500" role="status">
          Memuat riwayat transaksi...
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {!isLoading && !error && filteredTransactions.length === 0 && (
        <p className="text-sm text-gray-500">
          Tidak ada transaksi yang sesuai.
        </p>
      )}

      {/* TABEL RIWAYAT TRANSAKSI */}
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
              {filteredTransactions.map((trx) => (
                <tr
                  key={trx.databaseId}
                  onClick={() => handleOpenNota(trx)}
                  className="group hover:bg-[#FFFDF2] transition cursor-pointer"
                >
                  <td className="py-3.5 pr-3 font-extrabold text-[#8C0000] whitespace-nowrap">
                    {trx.id}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-gray-500 whitespace-nowrap">
                    {trx.waktu}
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
                          handleOpenNota(trx);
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
              ))}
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

      {/* MODAL POP-OUT NOTA DIGITAL (SESUAI FIGMA) */}
      {selectedNota && (
        <div className="print-reset-wrapper fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <div id="riwayat-print-sheet" className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden my-auto">
            {/* Header Merah Mandalika */}
            <div className="bg-[#8C0000] text-white p-5 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFE100] text-[#8C0000] font-black text-xl flex items-center justify-center shrink-0">
                  M
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Mandalika Motor</h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    Bengkel Motor Terbaik
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-[#FFE100] uppercase">Nota Digital</p>
                  <p className="text-xs font-extrabold">{selectedNota.fullId}</p>
                </div>
                <button
                  onClick={() => setSelectedNota(null)}
                  className="screen-only-single-page p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer"
                >
                  <X size={15} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Metadata Transaksi */}
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-y-3 gap-x-4">
                <div>
                  <p className="text-[11px] text-gray-400">Tanggal</p>
                  <p className="font-bold text-[#260000] mt-0.5">
                    {selectedNota.tanggalLengkap} &middot; {selectedNota.waktu}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Pelanggan</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.pelanggan}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Kasir</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.kasir}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Kendaraan</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.kendaraan}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Mekanik</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.mekanik}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-400">Metode</p>
                  <p className="font-bold text-[#260000] mt-0.5">{selectedNota.metode}</p>
                </div>
              </div>

              {/* Tabel Item Servis & Suku Cadang */}
              <div className="border border-gray-100 rounded-2xl overflow-hidden">
                <div className="grid grid-cols-12 bg-[#F5F1F1] px-3.5 py-2 text-[10px] font-extrabold text-[#8C0000] uppercase">
                  <span className="col-span-6">Deskripsi</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-2 text-right">Harga</span>
                  <span className="col-span-2 text-right">Jumlah</span>
                </div>
                <div className="divide-y divide-gray-100 px-3.5">
                  {selectedNota.items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 py-2.5 items-center">
                      <span className="col-span-6 font-bold text-[#260000] pr-1">
                        {item.deskripsi}
                      </span>
                      <span className="col-span-2 text-center text-gray-500">{item.qty}</span>
                      <span className="col-span-2 text-right text-gray-500">
                        {formatRupiah(item.harga)}
                      </span>
                      <span className="col-span-2 text-right font-extrabold text-[#260000]">
                        {formatRupiah(item.harga * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total, Stempel Lunas/Menunggu & Kembalian */}
              <div className="flex items-center justify-between gap-3 pt-1">
                {/* Stempel Status */}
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
                      {formatRupiah(selectedNota.subtotal)}
                    </span>
                  </div>

                  <div className="bg-[#260000] text-white px-4 py-2.5 rounded-2xl flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-300 uppercase">Total</span>
                    <span className="text-lg font-black text-[#FFE100]">
                      {formatRupiah(selectedNota.total)}
                    </span>
                  </div>

                  {selectedNota.metode === 'Tunai' && selectedNota.status === 'Lunas' && selectedNota.tunaiDiterima != null && selectedNota.kembalian != null && (
                    <>
                      <div className="flex justify-between text-gray-500 pl-6 pt-0.5">
                        <span>Tunai diterima</span>
                        <span className="font-bold text-[#260000]">
                          {formatRupiah(selectedNota.tunaiDiterima)}
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-500 pl-6">
                        <span>Kembalian</span>
                        <span className="font-bold text-[#260000]">
                          {formatRupiah(
                            selectedNota.kembalian ?? 0
                          )}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* QR Verifikasi Nota */}
              <div className="pt-3 border-t border-dashed border-gray-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl border border-gray-200 bg-white text-[#260000]">
                    <QrCode size={26} />
                  </div>
                  <div>
                    <p className="font-bold text-[#260000]">Scan untuk verifikasi nota</p>
                    <p className="text-[10px] text-gray-400">
                      mandalika.id/nota/{selectedNota.fullId.replace('#', '')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-[#8C0000]">Terima kasih sudah servis!</p>
                  <p className="text-[10px] text-gray-400">Simpan nota sebagai bukti servis.</p>
                </div>
              </div>

              {/* 3 Tombol Aksi Bawah: WhatsApp, Unduh PDF, Cetak */}
              <div className="screen-only-single-page grid grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleShareWhatsApp(selectedNota)}
                  className="py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 rounded-full border-2 border-[#8C0000] text-[#8C0000] hover:bg-[#8C0000] hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Download size={15} />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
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