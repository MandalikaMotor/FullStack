import { useState } from 'react';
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

const SAMPLE_TRANSACTIONS = [
  {
    id: 'MM-1112-007',
    fullId: '#MM-20261112-007',
    tanggal: 'Hari Ini',
    waktu: '14.32',
    pelanggan: 'Pak Rahman',
    kendaraan: 'Vario 125 · DR 1234 AB',
    kasir: 'Bocil Kematian',
    mekanik: 'Dedi',
    metode: 'QRIS',
    total: 230000,
    tunaiDiterima: 230000,
    status: 'Lunas',
    items: [
      { deskripsi: 'Servis rutin ringan', qty: 1, harga: 75000 },
      { deskripsi: 'Oli mesin 0.8 L', qty: 1, harga: 58000 },
      { deskripsi: 'Kampas rem depan', qty: 1, harga: 65000 },
      { deskripsi: 'Jasa servis kelistrikan', qty: 1, harga: 32000 },
    ],
  },
  {
    id: 'MM-1112-006',
    fullId: '#MM-20261112-006',
    tanggal: 'Hari Ini',
    waktu: '13.58',
    pelanggan: 'Bu Sari',
    kendaraan: 'Honda Beat · DR 2210 CD',
    kasir: 'Bocil Kematian',
    mekanik: 'Rafi',
    metode: 'QRIS',
    total: 185000,
    tunaiDiterima: 185000,
    status: 'Lunas',
    items: [
      { deskripsi: 'Ganti oli & filter udara', qty: 1, harga: 105000 },
      { deskripsi: 'Jasa servis ringan', qty: 1, harga: 80000 },
    ],
  },
  {
    id: 'MM-1112-005',
    fullId: '#MM-20261112-005',
    tanggal: 'Hari Ini',
    waktu: '13.10',
    pelanggan: 'Pak Joko',
    kendaraan: 'Yamaha NMAX · DR 5521 EF',
    kasir: 'Bocil Kematian',
    mekanik: 'Rafi',
    metode: 'Tunai',
    total: 342000,
    tunaiDiterima: 350000,
    status: 'Lunas',
    items: [
      { deskripsi: 'Servis CVT', qty: 1, harga: 120000 },
      { deskripsi: 'Oli mesin 1 L', qty: 1, harga: 75000 },
      { deskripsi: 'Kampas rem belakang', qty: 1, harga: 85000 },
      { deskripsi: 'Jasa servis manual', qty: 1, harga: 62000 },
    ],
  },
  {
    id: 'MM-1112-004',
    fullId: '#MM-20261112-004',
    tanggal: 'Hari Ini',
    waktu: '12.45',
    pelanggan: 'Dewi',
    kendaraan: 'Vario 125 · DR 7788 GH',
    kasir: 'Bocil Kematian',
    mekanik: 'Dedi',
    metode: 'VA BCA',
    total: 95000,
    tunaiDiterima: 0,
    status: 'Menunggu',
    items: [
      { deskripsi: 'Busi NGK CPR9EA', qty: 1, harga: 30000 },
      { deskripsi: 'Jasa cek kelistrikan', qty: 1, harga: 65000 },
    ],
  },
  {
    id: 'MM-1112-003',
    fullId: '#MM-20261112-003',
    tanggal: 'Hari Ini',
    waktu: '11.20',
    pelanggan: 'Lalu Ahmad',
    kendaraan: 'Supra X · DR 3342 IJ',
    kasir: 'Bocil Kematian',
    mekanik: 'Rafi',
    metode: 'QRIS',
    total: 1250000,
    tunaiDiterima: 1250000,
    status: 'Lunas',
    items: [
      { deskripsi: 'Overhaul mesin & ganti piston set', qty: 1, harga: 850000 },
      { deskripsi: 'Jasa turun mesin', qty: 1, harga: 400000 },
    ],
  },
  {
    id: 'MM-1112-002',
    fullId: '#MM-20261112-002',
    tanggal: 'Hari Ini',
    waktu: '10.15',
    pelanggan: 'Pak Hadi',
    kendaraan: 'Scoopy · DR 9087 KL',
    kasir: 'Bocil Kematian',
    mekanik: 'Dedi',
    metode: 'Tunai',
    total: 160000,
    tunaiDiterima: 200000,
    status: 'Lunas',
    items: [
      { deskripsi: 'Oli MPX2 0.8 L + Oli Gardan', qty: 1, harga: 78000 },
      { deskripsi: 'Jasa servis rutin', qty: 1, harga: 82000 },
    ],
  },
  {
    id: 'MM-1112-001',
    fullId: '#MM-20261112-001',
    tanggal: 'Hari Ini',
    waktu: '09.05',
    pelanggan: 'Ibu Ratna',
    kendaraan: 'Mio M3 · DR 4410 MN',
    kasir: 'Bocil Kematian',
    mekanik: 'Rafi',
    metode: 'VA BNI',
    total: 275000,
    tunaiDiterima: 0,
    status: 'Menunggu',
    items: [
      { deskripsi: 'Ban luar 80/90-14', qty: 1, harga: 215000 },
      { deskripsi: 'Jasa pasang ban', qty: 1, harga: 60000 },
    ],
  },
  {
    id: 'MM-1111-031',
    fullId: '#MM-20261111-031',
    tanggal: 'Kemarin',
    waktu: 'Kemarin 16.40',
    pelanggan: 'Rudi',
    kendaraan: 'Beat · DR 1190 OP',
    kasir: 'Bocil Kematian',
    mekanik: 'Dedi',
    metode: 'Tunai',
    total: 120000,
    tunaiDiterima: 0,
    status: 'Dibatalkan',
    items: [{ deskripsi: 'Servis CVT (Dibatalkan pelanggan)', qty: 1, harga: 120000 }],
  },
];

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

  // Filter daftar transaksi (Kasir hanya melihat transaksi Hari Ini)
  const filteredTransactions = SAMPLE_TRANSACTIONS.filter((trx) => {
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
            {['Semua', 'Lunas', 'Menunggu', 'Dibatalkan'].map((st) => (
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
            <p className="text-2xl font-black text-[#260000] mt-0.5">23</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Pendapatan hari ini</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{formatRupiah(4875000)}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#260000] flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Menunggu pembayaran</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">5</p>
          </div>
        </div>
      </div>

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
                  key={trx.id}
                  onClick={() => setSelectedNota(trx)}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden my-auto">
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
                  className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer"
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
                    {todayShort} · {selectedNota.waktu}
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
                          {formatRupiah(selectedNota.tunaiDiterima)}
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-500 pl-6">
                        <span>Kembalian</span>
                        <span className="font-bold text-[#260000]">
                          {formatRupiah(
                            Math.max(0, selectedNota.tunaiDiterima - selectedNota.total)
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
              <div className="grid grid-cols-3 gap-2 pt-2">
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