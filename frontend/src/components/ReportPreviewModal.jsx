import { useState, useMemo } from 'react';
import {
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Download,
  Printer,
  ArrowLeft,
} from 'lucide-react';
import { formatRupiah } from '../utils/formatRupiah';

const DAILY_BARS = [
  { hari: '1', nilai: 5.6, highlight: false },
  { hari: '2', nilai: 6.2, highlight: false },
  { hari: '3', nilai: 5.1, highlight: false },
  { hari: '4', nilai: 5.9, highlight: false },
  { hari: '5', nilai: 6.8, highlight: false },
  { hari: '6', nilai: 7.1, highlight: true },
  { hari: '7', nilai: 4.2, highlight: false },
  { hari: '8', nilai: 5.4, highlight: false },
  { hari: '9', nilai: 6.0, highlight: false },
  { hari: '10', nilai: 6.5, highlight: false },
  { hari: '11', nilai: 4.8, highlight: false },
  { hari: '12', nilai: 4.9, highlight: false },
];

const CATEGORY_ROWS = [
  { kategori: 'Servis', porsi: '58%', pendapatan: 39701000 },
  { kategori: 'Suku cadang', porsi: '27%', pendapatan: 18481500 },
  { kategori: 'Oli', porsi: '15%', pendapatan: 10267500 },
];

const PAYMENT_BREAKDOWN = [
  {
    metode: 'QRIS',
    persen: 52,
    trx: 162,
    barColor: 'bg-[#8C0000]',
    widthClass: 'w-[78%]',
  },
  {
    metode: 'Tunai',
    persen: 31,
    trx: 97,
    barColor: 'bg-[#FFE100]',
    widthClass: 'w-[52%]',
  },
  {
    metode: 'Virtual Account',
    persen: 17,
    trx: 53,
    barColor: 'bg-[#260000]',
    widthClass: 'w-[30%]',
  },
];

const SAMPLE_TRANSACTIONS = [
  { kode: 'MM-20261112-001', tanggal: '12 Nov 2026', layanan: 'Servis CVT & Oli MPX2', metode: 'QRIS', total: 245000 },
  { kode: 'MM-20261112-002', tanggal: '12 Nov 2026', layanan: 'Ganti Kampas Rem & Busi', metode: 'Tunai', total: 165000 },
  { kode: 'MM-20261112-003', tanggal: '12 Nov 2026', layanan: 'Servis Besar & Ban Depan', metode: 'VA BCA', total: 1850000 },
  { kode: 'MM-20261112-004', tanggal: '12 Nov 2026', layanan: 'Cek Kelistrikan & Aki', metode: 'QRIS', total: 390000 },
];

function buildMinimalPdfBlob({ title, period, printedBy, totalText, countText }) {
  const escapePdf = (str) =>
    String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const lines = [
    `Mandalika Motor - ${title}`,
    `Periode: ${period}`,
    `Total Pendapatan: ${totalText} | Jumlah Transaksi: ${countText}`,
    `Dicetak oleh: ${printedBy}`,
  ];

  const textOps = lines
    .map((line, idx) => `BT /F1 12 Tf 50 ${760 - idx * 24} Td (${escapePdf(line)}) Tj ET`)
    .join('\n');

  const streamContent = `${textOps}\n`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export default function ReportPreviewModal({
  isOpen,
  onClose,
  reportTitle = 'Laporan Transaksi',
  periodLabel = '1 – 12 November 2026',
  printedDateLabel = 'Dicetak 12 Nov 2026',
  printedBy = 'Bocil Kematian',
  totalPendapatan = 68450000,
  jumlahTransaksi = 312,
  rataRataTransaksi = 219000,
  transaksiTertinggi = 1850000,
}) {
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(1);

  const [options, setOptions] = useState({
    ringkasanKpi: true,
    grafikHarian: true,
    rincianKategoriMetode: true,
    daftarSemuaTransaksi: false,
  });

  const totalPages = options.daftarSemuaTransaksi ? 2 : 1;
  const activePage = Math.min(page, totalPages);

  const estimatedSize = useMemo(() => {
    let kb = 110;
    if (options.ringkasanKpi) kb += 45;
    if (options.grafikHarian) kb += 55;
    if (options.rincianKategoriMetode) kb += 30;
    if (options.daftarSemuaTransaksi) kb += 85;
    return `± ${kb} KB`;
  }, [options]);

  if (!isOpen) return null;

  const toggleOption = (key) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleZoomStep = (delta) => {
    setZoom((prev) => Math.min(130, Math.max(75, prev + delta)));
  };

  const handleDirectPrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const blob = buildMinimalPdfBlob({
      title: reportTitle,
      period: periodLabel,
      printedBy: `${printedBy} – Mandalika Motor`,
      totalText: formatRupiah(totalPendapatan),
      countText: String(jumlahTransaksi),
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${reportTitle.toLowerCase().replace(/\s+/g, '-')}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const maxBarVal = 8;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[#FAF6F5] w-full max-w-6xl rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* HEADER MODAL */}
        <div className="bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#8C0000] flex items-center justify-center shrink-0">
              <Eye size={20} strokeWidth={2.3} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#260000] leading-tight">
                Preview {reportTitle}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Tinjau hasil laporan sebelum diunduh atau dicetak
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup preview"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition cursor-pointer outline-none"
          >
            <X size={18} />
          </button>
        </div>

        {/* BODY MODAL: PANEL KIRI (INFO, OPSI, AKSI) + PANEL KANAN (PREVIEW LEMBAR A4) */}
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* KOLOM KIRI (4 KOLOM) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Informasi Laporan */}
            <div className="bg-white rounded-2xl p-4 shadow-2xs border border-gray-100 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 pb-1">
                <span className="text-[#8C0000] font-black">📄</span>
                <h3 className="font-extrabold text-[#260000] text-sm">Informasi Laporan</h3>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-gray-50">
                <span className="text-gray-400">Jenis Laporan</span>
                <span className="font-bold text-[#260000]">: {reportTitle}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-50">
                <span className="text-gray-400">Periode</span>
                <span className="font-bold text-[#260000]">: {periodLabel}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-50">
                <span className="text-gray-400">Ukuran</span>
                <span className="font-bold text-[#260000]">: A4 (Portrait)</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-gray-400">Perkiraan Ukuran</span>
                <span className="font-bold text-[#260000]">: {estimatedSize}</span>
              </div>
            </div>

            {/* Opsi Tampilan */}
            <div className="bg-white rounded-2xl p-4 shadow-2xs border border-gray-100 space-y-3 text-xs">
              <h3 className="font-extrabold text-[#260000] text-sm">Opsi Tampilan</h3>

              {[
                { key: 'ringkasanKpi', label: 'Ringkasan & KPI' },
                { key: 'grafikHarian', label: 'Grafik pendapatan harian' },
                { key: 'rincianKategoriMetode', label: 'Rincian per kategori & metode' },
                { key: 'daftarSemuaTransaksi', label: 'Daftar semua transaksi' },
              ].map((item) => {
                const active = options[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 py-1"
                  >
                    <span className="font-semibold text-[#260000]">{item.label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => toggleOption(item.key)}
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 outline-none ${
                        active ? 'bg-green-500' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-2xs transition-transform ${
                          active ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Tombol Aksi */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleDirectPrint}
                className="w-full py-3 rounded-xl bg-[#8C0000] hover:bg-[#6f0000] text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer outline-none"
              >
                <Printer size={16} />
                <span>Cetak</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full py-3 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer outline-none"
              >
                <Download size={16} />
                <span>Unduh PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-[#260000] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer outline-none"
              >
                <ArrowLeft size={15} />
                <span>Kembali</span>
              </button>
            </div>
          </div>

          {/* KOLOM KANAN (8 KOLOM): VIEWER DOKUMEN CUSTOM */}
          <div className="lg:col-span-8 bg-[#C9C9C9] rounded-2xl overflow-hidden border border-gray-300/80 shadow-inner">
            {/* Toolbar Viewer Atas */}
            <div className="bg-[#525659] text-white px-4 py-2 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer outline-none"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="px-2 py-0.5 rounded bg-black/30 font-mono font-bold">
                  {activePage}
                </span>
                <span className="text-gray-300">/ {totalPages}</span>
                <button
                  type="button"
                  disabled={activePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer outline-none"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleZoomStep(-10)}
                  className="p-1 rounded hover:bg-white/15 cursor-pointer outline-none"
                  title="Perkecil"
                >
                  <Minus size={14} />
                </button>
                <span className="px-2.5 py-0.5 rounded bg-black/30 font-bold">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => handleZoomStep(10)}
                  className="p-1 rounded hover:bg-white/15 cursor-pointer outline-none"
                  title="Perbesar"
                >
                  <Plus size={14} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  title="Unduh PDF"
                  className="p-1.5 rounded hover:bg-white/15 cursor-pointer outline-none"
                >
                  <Download size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleDirectPrint}
                  title="Cetak Langsung"
                  className="p-1.5 rounded hover:bg-white/15 cursor-pointer outline-none"
                >
                  <Printer size={15} />
                </button>
              </div>
            </div>

            {/* Area Lembar Kertas Laporan */}
            <div className="p-4 sm:p-6 overflow-auto max-h-[680px] flex justify-center">
              <div
                id="mandalika-print-sheet"
                style={{
                  transform: `scale(${zoom / 100})`,
                  transformOrigin: 'top center',
                }}
                className="w-full max-w-[700px] bg-white shadow-xl overflow-hidden transition-transform duration-150"
              >
                {/* Banner Merah Marun + Gelombang Kuning */}
                <div className="relative bg-gradient-to-r from-[#8C0000] via-[#7A0000] to-[#540000] text-white px-6 pt-5 pb-8">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#FFE100] text-[#8C0000] font-black text-xl flex items-center justify-center shrink-0">
                        M
                      </div>
                      <div>
                        <h4 className="text-lg font-extrabold leading-tight">Mandalika Motor</h4>
                        <p className="text-xs font-bold text-[#FFE100] mt-0.5">{reportTitle}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#FFE100] block">
                        PERIODE
                      </span>
                      <p className="text-xs font-extrabold mt-0.5">{periodLabel}</p>
                      <p className="text-[10px] text-red-100/80 mt-0.5">{printedDateLabel}</p>
                    </div>
                  </div>

                  {/* Aksen Gelombang Bawah Header */}
                  <div className="absolute inset-x-0 bottom-0 h-3.5 bg-[#FFE100] rounded-t-[100%]" />
                  <div className="absolute inset-x-0 bottom-0 h-2.5 bg-white rounded-t-[100%]" />
                </div>

                <div className="p-5 space-y-4">
                  {activePage === 1 ? (
                    <>
                      {/* 4 Kartu KPI */}
                      {options.ringkasanKpi && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="bg-[#FAF6F5] rounded-xl p-3 border border-red-100/60">
                            <p className="text-[10px] text-gray-500 font-semibold">
                              Total Pendapatan
                            </p>
                            <p className="text-sm font-black text-[#8C0000] mt-1">
                              {formatRupiah(totalPendapatan)}
                            </p>
                          </div>
                          <div className="bg-[#FAF6F5] rounded-xl p-3 border border-red-100/60">
                            <p className="text-[10px] text-gray-500 font-semibold">
                              Jumlah Transaksi
                            </p>
                            <p className="text-sm font-black text-[#260000] mt-1">
                              {jumlahTransaksi}
                            </p>
                          </div>
                          <div className="bg-[#FAF6F5] rounded-xl p-3 border border-red-100/60">
                            <p className="text-[10px] text-gray-500 font-semibold">
                              Rata-rata / Transaksi
                            </p>
                            <p className="text-sm font-black text-[#260000] mt-1">
                              {formatRupiah(rataRataTransaksi)}
                            </p>
                          </div>
                          <div className="bg-[#FAF6F5] rounded-xl p-3 border border-red-100/60">
                            <p className="text-[10px] text-gray-500 font-semibold">
                              Transaksi Tertinggi
                            </p>
                            <p className="text-sm font-black text-[#260000] mt-1">
                              {formatRupiah(transaksiTertinggi)}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Grafik Pendapatan Harian & Rincian per Kategori */}
                      {(options.grafikHarian || options.rincianKategoriMetode) && (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                          {options.grafikHarian && (
                            <div
                              className={`${
                                options.rincianKategoriMetode ? 'md:col-span-7' : 'md:col-span-12'
                              } bg-white rounded-xl border border-gray-100 p-3.5 space-y-2`}
                            >
                              <h5 className="text-xs font-extrabold text-[#260000]">
                                Pendapatan Harian (juta rupiah)
                              </h5>

                              <div className="flex items-end gap-2 pt-4">
                                <div className="flex flex-col justify-between h-28 text-[9px] text-gray-400 pr-1 select-none">
                                  <span>8</span>
                                  <span>6</span>
                                  <span>4</span>
                                  <span>2</span>
                                  <span>0</span>
                                </div>

                                <div className="flex-1 grid grid-cols-12 gap-1.5 items-end h-28 border-b border-gray-200 pb-0.5">
                                  {DAILY_BARS.map((b) => {
                                    const pct = Math.min(100, Math.round((b.nilai / maxBarVal) * 100));
                                    return (
                                      <div
                                        key={b.hari}
                                        className="flex flex-col items-center justify-end h-full"
                                      >
                                        <span className="text-[8px] font-bold text-[#260000] mb-0.5">
                                          {String(b.nilai).replace('.', ',')}
                                        </span>
                                        <div
                                          style={{ height: `${pct}%` }}
                                          className={`w-full rounded-t-xs ${
                                            b.highlight ? 'bg-[#FFE100]' : 'bg-[#8C0000]'
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="grid grid-cols-12 gap-1.5 pl-5 text-[9px] text-gray-500 font-semibold text-center">
                                {DAILY_BARS.map((b) => (
                                  <span key={b.hari}>{b.hari}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {options.rincianKategoriMetode && (
                            <div
                              className={`${
                                options.grafikHarian ? 'md:col-span-5' : 'md:col-span-12'
                              } bg-white rounded-xl border border-gray-100 p-3.5 space-y-2.5`}
                            >
                              <h5 className="text-xs font-extrabold text-[#260000]">
                                Rincian per Kategori
                              </h5>

                              <table className="w-full text-left text-[10px]">
                                <thead>
                                  <tr className="text-[#8C0000] border-b border-gray-100 font-bold">
                                    <th className="py-1">KATEGORI</th>
                                    <th className="py-1">PORSI</th>
                                    <th className="py-1 text-right">PENDAPATAN</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                  {CATEGORY_ROWS.map((row) => (
                                    <tr key={row.kategori}>
                                      <td className="py-2 font-bold text-[#260000]">
                                        {row.kategori}
                                      </td>
                                      <td className="py-2 text-gray-500">{row.porsi}</td>
                                      <td className="py-2 text-right font-extrabold text-[#260000]">
                                        {formatRupiah(row.pendapatan)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Metode Pembayaran */}
                      {options.rincianKategoriMetode && (
                        <div className="pt-1 space-y-2.5">
                          <h5 className="text-xs font-extrabold text-[#260000]">
                            Metode Pembayaran
                          </h5>

                          <div className="space-y-2">
                            {PAYMENT_BREAKDOWN.map((pm) => (
                              <div
                                key={pm.metode}
                                className="grid grid-cols-12 items-center gap-2 text-[11px]"
                              >
                                <span className="col-span-3 font-bold text-[#260000]">
                                  {pm.metode}
                                </span>
                                <div className="col-span-6 h-2.5 rounded-full bg-gray-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${pm.barColor} ${pm.widthClass}`}
                                  />
                                </div>
                                <span className="col-span-3 text-right font-bold text-[#260000]">
                                  {pm.persen}% · {pm.trx} trx
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Halaman 2 saat "Daftar semua transaksi" diaktifkan */
                    <div className="space-y-3">
                      <h5 className="text-xs font-extrabold text-[#260000]">
                        Daftar Semua Transaksi ({periodLabel})
                      </h5>
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="border-b border-gray-200 text-gray-500">
                            <th className="py-2">No. Nota</th>
                            <th className="py-2">Tanggal</th>
                            <th className="py-2">Layanan / Part</th>
                            <th className="py-2">Metode</th>
                            <th className="py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {SAMPLE_TRANSACTIONS.map((trx) => (
                            <tr key={trx.kode}>
                              <td className="py-2 font-bold text-[#260000]">{trx.kode}</td>
                              <td className="py-2 text-gray-500">{trx.tanggal}</td>
                              <td className="py-2 text-gray-700">{trx.layanan}</td>
                              <td className="py-2 font-semibold">{trx.metode}</td>
                              <td className="py-2 text-right font-extrabold text-[#8C0000]">
                                {formatRupiah(trx.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Footer Lembar Laporan */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                    <span>
                      Dicetak oleh {printedBy} · Mandalika Motor
                    </span>
                    <span>
                      Halaman {activePage} / {totalPages}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}