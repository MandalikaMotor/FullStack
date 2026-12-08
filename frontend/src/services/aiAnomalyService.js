/**
 * Service & data layer untuk Deteksi Anomali Mandalika Motor.
 * Hubungkan `requestAIAnomalyDetailAnalysis` ke endpoint backend AI
 * (misalnya POST /api/ai/anomaly-detail) saat integrasi server siap.
 */

export const INITIAL_ANOMALY_LIST = [
  {
    id: 'ANM-001',
    nomorTransaksi: 'MM-20261212-001',
    kategori: 'Ketidaksesuaian Nominal',
    kategoriSingkat: 'Nominal',
    deskripsiSingkat: 'Nominal pembayaran tidak sesuai dengan total tagihan',
    prioritas: 'Tinggi',
    status: 'Belum Ditinjau',
    tanggalWaktu: '12 Des 2026, 10:45',
    totalTagihan: 540000,
    nominalDiterima: 500000,
    selisih: 40000,
    metodePembayaran: 'QRIS',
    kasir: 'Siti Aminah',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
  {
    id: 'ANM-002',
    nomorTransaksi: 'MM-20261212-002',
    kategori: 'Notifikasi Pembayaran Berulang',
    kategoriSingkat: 'Pembayaran',
    deskripsiSingkat: 'Notifikasi konfirmasi pembayaran muncul berulang untuk satu nota',
    prioritas: 'Sedang',
    status: 'Belum Ditinjau',
    tanggalWaktu: '12 Des 2026, 09:30',
    totalTagihan: 185000,
    nominalDiterima: 185000,
    selisih: 0,
    metodePembayaran: 'QRIS',
    kasir: 'Bocil Kematian',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
  {
    id: 'ANM-003',
    nomorTransaksi: 'MM-20261212-003',
    kategori: 'Pola Transaksi Tidak Biasa',
    kategoriSingkat: 'Pola Transaksi',
    deskripsiSingkat: 'Frekuensi transaksi beruntun dengan nilai di luar pola harian',
    prioritas: 'Tinggi',
    status: 'Belum Ditinjau',
    tanggalWaktu: '12 Des 2026, 08:20',
    totalTagihan: 120000,
    nominalDiterima: 120000,
    selisih: 0,
    metodePembayaran: 'Tunai',
    kasir: 'Bocil Kematian',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
  {
    id: 'ANM-004',
    nomorTransaksi: 'MM-20261211-045',
    kategori: 'Ketidaksesuaian Nominal',
    kategoriSingkat: 'Nominal',
    deskripsiSingkat: 'Nominal pembayaran tidak sesuai dengan total tagihan',
    prioritas: 'Sedang',
    status: 'Belum Ditinjau',
    tanggalWaktu: '11 Des 2026, 16:20',
    totalTagihan: 185000,
    nominalDiterima: 170000,
    selisih: 15000,
    metodePembayaran: 'Tunai',
    kasir: 'Rina Marlina',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
  {
    id: 'ANM-005',
    nomorTransaksi: 'MM-20261211-012',
    kategori: 'Notifikasi Pembayaran Berulang',
    kategoriSingkat: 'Pembayaran',
    deskripsiSingkat: 'Callback pembayaran terdeteksi dua kali dalam 45 detik',
    prioritas: 'Sedang',
    status: 'Belum Ditinjau',
    tanggalWaktu: '11 Des 2026, 11:30',
    totalTagihan: 140000,
    nominalDiterima: 140000,
    selisih: 0,
    metodePembayaran: 'VA BCA',
    kasir: 'Rina Marlina',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
  {
    id: 'ANM-006',
    nomorTransaksi: 'MM-20261210-032',
    kategori: 'Ketidaksesuaian Nominal',
    kategoriSingkat: 'Nominal',
    deskripsiSingkat: 'Pembulatan nominal transaksi berbeda dari rincian item',
    prioritas: 'Rendah',
    status: 'Selesai',
    tanggalWaktu: '10 Des 2026, 13:15',
    totalTagihan: 220000,
    nominalDiterima: 220000,
    selisih: 0,
    metodePembayaran: 'Tunai',
    kasir: 'Dimas Pratama',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI:
      'Transaksi telah diverifikasi. Selisih awal disebabkan pembulatan diskon servis dan nominal yang diterima sudah sesuai dengan total akhir.',
  },
  {
    id: 'ANM-007',
    nomorTransaksi: 'MM-20261210-018',
    kategori: 'Pola Transaksi Tidak Biasa',
    kategoriSingkat: 'Pola Transaksi',
    deskripsiSingkat: 'Transaksi suku cadang tunggal di luar jam ramai bengkel',
    prioritas: 'Rendah',
    status: 'Selesai',
    tanggalWaktu: '10 Des 2026, 12:40',
    totalTagihan: 95000,
    nominalDiterima: 95000,
    selisih: 0,
    metodePembayaran: 'QRIS',
    kasir: 'Siti Aminah',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI:
      'Pola transaksi terkonfirmasi wajar: pelanggan membeli oli/busi secara langsung tanpa paket servis.',
  },
  {
    id: 'ANM-008',
    nomorTransaksi: 'MM-20261209-011',
    kategori: 'Pola Transaksi Tidak Biasa',
    kategoriSingkat: 'Pola Transaksi',
    deskripsiSingkat: 'Perubahan rincian item nota sebelum pembayaran diselesaikan',
    prioritas: 'Sedang',
    status: 'Belum Ditinjau',
    tanggalWaktu: '09 Des 2026, 15:10',
    totalTagihan: 210000,
    nominalDiterima: 210000,
    selisih: 0,
    metodePembayaran: 'Tunai',
    kasir: 'Dimas Pratama',
    statusPembayaran: 'Berhasil',
    periode: '7 hari terakhir',
    analisisAI: null,
  },
];

export const WEEKLY_ANOMALY_TREND = {
  '7 hari terakhir': [
    { hari: 'Sen', jumlah: 2 },
    { hari: 'Sel', jumlah: 1 },
    { hari: 'Rab', jumlah: 3 },
    { hari: 'Kam', jumlah: 0 },
    { hari: 'Jum', jumlah: 2 },
    { hari: 'Sab', jumlah: 4 },
    { hari: 'Min', jumlah: 1 },
  ],
  '14 hari terakhir': [
    { hari: 'Sen', jumlah: 3 },
    { hari: 'Sel', jumlah: 2 },
    { hari: 'Rab', jumlah: 4 },
    { hari: 'Kam', jumlah: 1 },
    { hari: 'Jum', jumlah: 3 },
    { hari: 'Sab', jumlah: 5 },
    { hari: 'Min', jumlah: 2 },
  ],
  '30 hari terakhir': [
    { hari: 'Sen', jumlah: 4 },
    { hari: 'Sel', jumlah: 3 },
    { hari: 'Rab', jumlah: 5 },
    { hari: 'Kam', jumlah: 2 },
    { hari: 'Jum', jumlah: 4 },
    { hari: 'Sab', jumlah: 6 },
    { hari: 'Min', jumlah: 2 },
  ],
};

export async function requestAIAnomalyDetailAnalysis(anomaly) {
  // Integrasi endpoint backend AI (aktifkan jika route API sudah tersedia):
  // const res = await fetch('/api/ai/anomaly-detail', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ anomaly }),
  // });
  // if (res.ok) {
  //   const data = await res.json();
  //   return data.analysis;
  // }

  await new Promise((resolve) => setTimeout(resolve, 500));

  const formatIDR = (val) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
      .format(val)
      .replace(/\s+/g, '');

  if (anomaly.selisih > 0) {
    return `Transaksi ${anomaly.nomorTransaksi} oleh ${anomaly.kasir} melalui ${
      anomaly.metodePembayaran
    } mencatat total tagihan ${formatIDR(anomaly.totalTagihan)}, namun nominal diterima ${formatIDR(
      anomaly.nominalDiterima
    )} sehingga terdapat selisih ${formatIDR(
      anomaly.selisih
    )}. Periksa mutasi/log pembayaran dan konfirmasi ke kasir apakah ada potongan yang belum tercatat pada sistem.`;
  }

  return `Transaksi ${anomaly.nomorTransaksi} oleh ${anomaly.kasir} (${
    anomaly.metodePembayaran
  }, ${formatIDR(anomaly.totalTagihan)}) ditandai pada kategori "${
    anomaly.kategori
  }" (${anomaly.deskripsiSingkat.toLowerCase()}). Disarankan mencocokkan log transaksi kasir dan riwayat nota pada jam ${
    anomaly.tanggalWaktu
  } sebelum menentukan status akhir.`;
}