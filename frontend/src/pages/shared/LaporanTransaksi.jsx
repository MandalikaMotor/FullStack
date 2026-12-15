import { useState, useMemo } from 'react';
import {
  Download,
  Printer,
  X,
  TrendingUp,
  Receipt,
  Award,
  Lock,
  Wallet,
  Search,
  CheckCircle2,
  Clock,
  Wrench,
  Eye,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ArrowLeft,
} from 'lucide-react';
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
import { formatRupiah } from '../../utils/formatRupiah';
import CustomDatePicker from '../../components/CustomDatePicker';

const DATA_BY_PERIOD = {
  harian: {
    label: 'Hari Ini',
    omzet: 4875000,
    pertumbuhan: '+12% dari kemarin',
    totalTrx: 23,
    lunasTrx: 18,
    menungguTrx: 4,
    batalTrx: 1,
    rataRata: 211950,
    rataServisRingan: 145000,
    rataServisBesar: 680000,
    rataSparepart: 178000,
    tertinggi: 1250000,
    ketTertinggi: 'Servis besar & ganti rantai',
    chart: [
      { label: '08.00', nilai: 350000 },
      { label: '09.00', nilai: 550000 },
      { label: '10.00', nilai: 820000 },
      { label: '11.00', nilai: 1100000 },
      { label: '12.00', nilai: 450000 },
      { label: '13.00', nilai: 700000 },
      { label: '14.00', nilai: 905000 },
    ],
    transactions: [
      {
        nota: 'MM-1112-007',
        waktu: '14.32',
        pelanggan: 'Pak Rahman',
        kendaraan: 'Vario 125 / DR 1234 AB',
        layanan: 'Servis rutin + kampas rem depan',
        metode: 'QRIS',
        total: 230000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-006',
        waktu: '13.58',
        pelanggan: 'Bu Sari',
        kendaraan: 'Honda Beat / DR 2210 CD',
        layanan: 'Ganti oli mesin & filter udara',
        metode: 'QRIS',
        total: 185000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-005',
        waktu: '13.10',
        pelanggan: 'Pak Joko',
        kendaraan: 'Yamaha NMAX / DR 5521 EF',
        layanan: 'Servis CVT + kampas rem belakang',
        metode: 'Tunai',
        total: 342000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-004',
        waktu: '12.45',
        pelanggan: 'Dewi',
        kendaraan: 'Vario 125 / DR 7788 GH',
        layanan: 'Ganti busi NGK & cek kelistrikan',
        metode: 'Virtual Account',
        total: 95000,
        status: 'Menunggu',
      },
      {
        nota: 'MM-1112-003',
        waktu: '11.20',
        pelanggan: 'Lalu Ahmad',
        kendaraan: 'Supra X / DR 3342 IJ',
        layanan: 'Servis besar & ganti rantai set',
        metode: 'QRIS',
        total: 1250000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-002',
        waktu: '10.15',
        pelanggan: 'Pak Hadi',
        kendaraan: 'Scoopy / DR 9087 KL',
        layanan: 'Ganti oli MPX2 + oli gardan',
        metode: 'Tunai',
        total: 160000,
        status: 'Lunas',
      },
    ],
  },
  mingguan: {
    label: 'Minggu Ini (7 Hari)',
    omzet: 24650000,
    pertumbuhan: '+8.4% dari minggu lalu',
    totalTrx: 118,
    lunasTrx: 109,
    menungguTrx: 6,
    batalTrx: 3,
    rataRata: 208890,
    rataServisRingan: 142000,
    rataServisBesar: 740000,
    rataSparepart: 185000,
    tertinggi: 1850000,
    ketTertinggi: 'Overhaul mesin matic',
    chart: [
      { label: 'Sen', nilai: 2800000 },
      { label: 'Sel', nilai: 3100000 },
      { label: 'Rab', nilai: 2950000 },
      { label: 'Kam', nilai: 3400000 },
      { label: 'Jum', nilai: 3200000 },
      { label: 'Sab', nilai: 4900000 },
      { label: 'Min', nilai: 4300000 },
    ],
    transactions: [
      {
        nota: 'MM-1111-029',
        waktu: 'Sab, 15.10',
        pelanggan: 'Hendra Wijaya',
        kendaraan: 'PCX 160 / DR 8812 AA',
        layanan: 'Overhaul mesin matic + roller & v-belt',
        metode: 'QRIS',
        total: 1850000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1110-021',
        waktu: 'Jum, 14.05',
        pelanggan: 'Pak Zulkifli',
        kendaraan: 'CB150R / DR 6120 BB',
        layanan: 'Ganti rantai set + kampas kopling',
        metode: 'Virtual Account',
        total: 890000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1109-018',
        waktu: 'Kam, 11.40',
        pelanggan: 'Mbak Nisa',
        kendaraan: 'Vespa Sprint / DR 4099 CC',
        layanan: 'Servis CVT lengkap + ban belakang',
        metode: 'QRIS',
        total: 760000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1108-014',
        waktu: 'Rab, 16.20',
        pelanggan: 'Bagus Pratama',
        kendaraan: 'Aerox 155 / DR 7311 DD',
        layanan: 'Ganti aki GS 12V + servis injeksi',
        metode: 'Tunai',
        total: 465000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1107-009',
        waktu: 'Sel, 10.30',
        pelanggan: 'Ibu Yuni',
        kendaraan: 'Scoopy / DR 5102 EE',
        layanan: 'Ganti oli + kampas rem depan',
        metode: 'Virtual Account',
        total: 145000,
        status: 'Menunggu',
      },
    ],
  },
  bulanan: {
    label: 'Bulan Ini',
    omzet: 68450000,
    pertumbuhan: '+15.2% dari bulan lalu',
    totalTrx: 312,
    lunasTrx: 294,
    menungguTrx: 12,
    batalTrx: 6,
    rataRata: 219000,
    rataServisRingan: 148000,
    rataServisBesar: 795000,
    rataSparepart: 192000,
    tertinggi: 1850000,
    ketTertinggi: 'Servis besar & sparepart',
    chart: [
      { label: '1', nilai: 5600000 },
      { label: '2', nilai: 6200000 },
      { label: '3', nilai: 5100000 },
      { label: '4', nilai: 5900000 },
      { label: '5', nilai: 6800000 },
      { label: '6', nilai: 7100000 },
      { label: '7', nilai: 4200000 },
      { label: '8', nilai: 5400000 },
      { label: '9', nilai: 6000000 },
      { label: '10', nilai: 6500000 },
      { label: '11', nilai: 4800000 },
      { label: '12', nilai: 4850000 },
    ],
    transactions: [
      {
        nota: 'MM-1111-029',
        waktu: '11 Nov 2026',
        pelanggan: 'Hendra Wijaya',
        kendaraan: 'PCX 160 / DR 8812 AA',
        layanan: 'Servis besar & sparepart CVT',
        metode: 'QRIS',
        total: 1850000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1105-044',
        waktu: '05 Nov 2026',
        pelanggan: 'Arman Maulana',
        kendaraan: 'KLX 150 / DR 9921 FF',
        layanan: 'Turun mesin & ganti blok seher',
        metode: 'Virtual Account',
        total: 1620000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-003',
        waktu: '12 Nov 2026',
        pelanggan: 'Lalu Ahmad',
        kendaraan: 'Supra X / DR 3342 IJ',
        layanan: 'Servis besar & ganti rantai set',
        metode: 'QRIS',
        total: 1250000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1102-019',
        waktu: '02 Nov 2026',
        pelanggan: 'Siti Aminah',
        kendaraan: 'NMAX / DR 2488 GG',
        layanan: 'Ganti sepasang ban luar + servis',
        metode: 'Tunai',
        total: 640000,
        status: 'Lunas',
      },
      {
        nota: 'MM-1112-004',
        waktu: '12 Nov 2026',
        pelanggan: 'Dewi',
        kendaraan: 'Vario 125 / DR 7788 GH',
        layanan: 'Ganti busi NGK & cek kelistrikan',
        metode: 'Virtual Account',
        total: 95000,
        status: 'Menunggu',
      },
    ],
  },
};

function normalizePaymentMethod(metode) {
  const raw = String(metode || '').toLowerCase();
  if (raw.includes('qris')) return 'QRIS';
  if (raw.includes('tunai')) return 'Tunai';
  return 'Virtual Account';
}

function groupTransactionsByMethod(transactions = []) {
  const order = ['QRIS', 'Tunai', 'Virtual Account'];
  const map = {
    QRIS: [],
    Tunai: [],
    'Virtual Account': [],
  };

  transactions.forEach((trx) => {
    const key = normalizePaymentMethod(trx.metode);
    map[key].push(trx);
  });

  return order.map((method) => {
    const items = [...map[method]].sort((a, b) => b.total - a.total);
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    return {
      method,
      items,
      subtotal,
    };
  });
}

function wrapCanvasText(ctx, text, maxWidth) {
  const cleanText = String(text || '');
  if (!cleanText) return [''];
  const words = cleanText.split(/\s+/);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (let i = 0; i < word.length; i += 1) {
          const nextChunk = chunk + word[i];
          if (ctx.measureText(nextChunk).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = word[i];
          } else {
            chunk = nextChunk;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  });

  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function ExactNominalTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;

  const nominal = Number(payload[0].value) || 0;

  return (
    <div className="px-3.5 py-2 rounded-xl bg-[#260000] text-[#FFE100] font-black text-xs sm:text-sm shadow-lg border border-[#8C0000]/50 whitespace-nowrap">
      {formatRupiah(nominal)}
    </div>
  );
}

function drawRoundedRect(ctx, x, y, w, h, r, fillColor, strokeColor = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawCanvasHeader(ctx, width, periodText, printedDateText) {
  const headerH = 140;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, headerH);

  drawRoundedRect(ctx, 48, 34, 62, 62, 15, '#8C0000');
  ctx.fillStyle = '#FFE100';
  ctx.font = '900 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', 79, 66);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8C0000';
  ctx.font = '900 30px sans-serif';
  ctx.fillText('Mandalika Motor', 128, 62);

  ctx.fillStyle = '#260000';
  ctx.font = '700 17px sans-serif';
  ctx.fillText('Laporan Transaksi Kasir', 128, 92);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8C0000';
  ctx.font = '800 12px sans-serif';
  ctx.fillText('PERIODE', width - 48, 44);

  ctx.fillStyle = '#260000';
  ctx.font = '800 19px sans-serif';
  ctx.fillText(periodText, width - 48, 70);

  ctx.fillStyle = '#6B7280';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(`Dicetak ${printedDateText}`, width - 48, 94);

  // Garis merah tegas di bawah header putih
  ctx.fillStyle = '#8C0000';
  ctx.fillRect(48, headerH - 4, width - 96, 3.5);

  return headerH + 22;
}

function drawCanvasFooter(
  ctx,
  width,
  height,
  printedBy,
  paperSize,
  orientation,
  pageNumber,
  totalPages
) {
  const footerY = height - 36;
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, footerY - 14);
  ctx.lineTo(width - 48, footerY - 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#6B7280';
  ctx.font = '600 12px sans-serif';
  ctx.fillText(
    `Dicetak oleh ${printedBy} · Mandalika Motor (${paperSize} - ${orientation})`,
    48,
    footerY
  );

  ctx.textAlign = 'right';
  ctx.fillText(`Halaman ${pageNumber} / ${totalPages}`, width - 48, footerY);
}

function buildFullCashierReportCanvases({
  periodText,
  printedDateText,
  printedBy,
  paperSize,
  orientation,
  data,
  payments,
}) {
  const RENDER_SCALE = 2;
  const isLandscape = orientation === 'Landscape';
  const width = isLandscape ? 1400 : 1000;
  const height = isLandscape ? 1000 : 1414;
  const leftEdge = 48;
  const rightEdge = width - 48;
  const contentWidth = rightEdge - leftEdge;
  const bottomLimit = height - 74;

  const colNotaX = leftEdge + 12;
  const colWaktuX = leftEdge + 114;
  const colCustX = leftEdge + 184;
  const colCustW = 215;
  const colSvcX = colCustX + colCustW + 14;
  const colNominalRightX = rightEdge - 12;
  const colNominalW = 132;
  const colMethodW = 165;
  const colMethodX = colNominalRightX - colNominalW - colMethodW - 14;
  const colSvcW = Math.max(120, colMethodX - colSvcX - 14);

  const sortedTransactions = [...(data.transactions || [])].sort((a, b) => b.total - a.total);
  const groupedByMethod = groupTransactionsByMethod(data.transactions || []);
  const highestTrx = sortedTransactions[0]?.total || data.tertinggi;
  const lowestTrx = sortedTransactions[sortedTransactions.length - 1]?.total || 0;

  const pages = [];
  let ctx = null;
  let y = 0;

  const startNewPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * RENDER_SCALE;
    canvas.height = height * RENDER_SCALE;
    const c2d = canvas.getContext('2d');
    c2d.scale(RENDER_SCALE, RENDER_SCALE);
    c2d.fillStyle = '#FFFFFF';
    c2d.fillRect(0, 0, width, height);
    y = drawCanvasHeader(c2d, width, periodText, printedDateText);
    pages.push(canvas);
    ctx = c2d;
  };

  const ensureSpace = (neededHeight) => {
    if (!ctx || y + neededHeight > bottomLimit) {
      startNewPage();
    }
  };

  startNewPage();

  // 1. 4 Kartu KPI Utama
  ensureSpace(124);
  const kpis = [
    { label: 'Total Pendapatan', value: formatRupiah(data.omzet), accent: true },
    { label: 'Jumlah Transaksi', value: `${data.totalTrx}`, accent: false },
    { label: 'Rata-rata / Transaksi', value: formatRupiah(data.rataRata), accent: false },
    {
      label: 'Tertinggi / Terendah',
      value: `${formatRupiah(highestTrx)} / ${formatRupiah(lowestTrx)}`,
      accent: false,
    },
  ];

  const gap = 16;
  const cardW = (contentWidth - gap * 3) / 4;
  const cardH = 100;

  kpis.forEach((k, idx) => {
    const x = leftEdge + idx * (cardW + gap);
    drawRoundedRect(ctx, x, y, cardW, cardH, 14, '#FAF6F5', '#EFE4E4');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#6B7280';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(k.label, x + 16, y + 30);

    ctx.fillStyle = k.accent ? '#8C0000' : '#260000';
    ctx.font = idx === 3 ? '800 15px sans-serif' : '900 22px sans-serif';
    ctx.fillText(k.value, x + 16, y + 70, cardW - 32);
  });

  y += cardH + 26;

  // 2. Grafik Pendapatan Harian & Rincian per Kategori
  ensureSpace(325);
  const rowH = 300;
  const leftW = Math.round(contentWidth * 0.56);
  const rightW = contentWidth - leftW - 20;

  drawRoundedRect(ctx, leftEdge, y, leftW, rowH, 16, '#FFFFFF', '#E5E7EB');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 17px sans-serif';
  ctx.fillText(`Pendapatan Harian (${data.label})`, leftEdge + 20, y + 30);

  const plotX = leftEdge + 24;
  const plotY = y + 66;
  const plotW = leftW - 48;
  const plotH = 185;
  const maxVal = Math.max(...data.chart.map((d) => d.nilai), 1);

  drawRoundedRect(ctx, plotX - 8, plotY - 8, plotW + 16, plotH + 40, 12, '#FBF8F8');

  const barGap = 14;
  const barW = Math.max(18, (plotW - barGap * (data.chart.length + 1)) / data.chart.length);

  data.chart.forEach((item, idx) => {
    const bx = plotX + barGap + idx * (barW + barGap);
    const bh = Math.max(14, Math.round((item.nilai / maxVal) * (plotH - 26)));
    const by = plotY + plotH - bh;
    const isLast = idx === data.chart.length - 1;

    drawRoundedRect(ctx, bx, by, barW, bh, 5, isLast ? '#FFE100' : '#8C0000');

    ctx.fillStyle = '#260000';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(item.nilai / 1000)}rb`, bx + barW / 2, by - 5);

    ctx.fillStyle = '#6B7280';
    ctx.font = '700 11px sans-serif';
    ctx.fillText(item.label, bx + barW / 2, plotY + plotH + 18);
  });

  const rx = leftEdge + leftW + 20;
  drawRoundedRect(ctx, rx, y, rightW, rowH, 16, '#FFFFFF', '#E5E7EB');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 17px sans-serif';
  ctx.fillText('Rincian per Kategori', rx + 20, y + 30);

  const categories = [
    { nama: 'Servis', porsi: '58%', nilai: Math.round(data.omzet * 0.58) },
    { nama: 'Suku cadang', porsi: '27%', nilai: Math.round(data.omzet * 0.27) },
    { nama: 'Oli', porsi: '15%', nilai: Math.round(data.omzet * 0.15) },
  ];

  let ty = y + 66;
  ctx.fillStyle = '#8C0000';
  ctx.font = '800 11px sans-serif';
  ctx.fillText('KATEGORI', rx + 20, ty);
  ctx.fillText('PORSI', rx + rightW * 0.44, ty);
  ctx.textAlign = 'right';
  ctx.fillText('PENDAPATAN', rx + rightW - 20, ty);

  ty += 14;
  ctx.strokeStyle = '#F3F4F6';
  ctx.beginPath();
  ctx.moveTo(rx + 20, ty);
  ctx.lineTo(rx + rightW - 20, ty);
  ctx.stroke();

  categories.forEach((cat) => {
    ty += 56;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#260000';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(cat.nama, rx + 20, ty);

    ctx.fillStyle = '#6B7280';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(cat.porsi, rx + rightW * 0.44, ty);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#260000';
    ctx.font = '800 15px sans-serif';
    ctx.fillText(formatRupiah(cat.nilai), rx + rightW - 20, ty);
  });

  y += rowH + 24;

  // 3. Rincian per Metode Pembayaran & Rata-rata per Jenis Pekerjaan
  ensureSpace(190);
  const halfW = (contentWidth - 20) / 2;

  drawRoundedRect(ctx, leftEdge, y, halfW, 175, 18, '#FFFFFF', '#E5E7EB');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 16px sans-serif';
  ctx.fillText('Rincian per Metode Pembayaran', leftEdge + 20, y + 30);

  let py = y + 56;
  payments.forEach((pm) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#260000';
    ctx.font = '700 13px sans-serif';
    ctx.fillText(pm.nama, leftEdge + 20, py + 11, 125);

    const barBgX = leftEdge + 152;
    const barBgW = Math.max(60, halfW - 345);
    drawRoundedRect(ctx, barBgX, py + 2, barBgW, 12, 6, '#F3F4F6');

    const fillHex = pm.color.includes('FFE100')
      ? '#FFE100'
      : pm.color.includes('260000')
        ? '#260000'
        : '#8C0000';
    const fillW = Math.max(14, Math.round((pm.persen / 100) * barBgW));
    drawRoundedRect(ctx, barBgX, py + 2, fillW, 12, 6, fillHex);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#260000';
    ctx.font = '700 12px sans-serif';
    ctx.fillText(
      `${pm.persen}% (${pm.trx} trx) · ${formatRupiah(pm.nominal)}`,
      leftEdge + halfW - 18,
      py + 11,
      180
    );

    py += 36;
  });

  const avgX = leftEdge + halfW + 20;
  drawRoundedRect(ctx, avgX, y, halfW, 175, 18, '#FFFFFF', '#E5E7EB');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 16px sans-serif';
  ctx.fillText('Rata-rata per Jenis Pekerjaan', avgX + 20, y + 30);

  const avgRows = [
    { label: 'Servis Rutin / Ringan', val: formatRupiah(data.rataServisRingan) },
    { label: 'Suku Cadang & Oli', val: formatRupiah(data.rataSparepart) },
    { label: 'Servis Besar / Overhaul', val: formatRupiah(data.rataServisBesar) },
    { label: 'Rata-rata Semua Nota', val: formatRupiah(data.rataRata) },
  ];

  let ay = y + 56;
  avgRows.forEach((ar) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B5563';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(ar.label, avgX + 20, ay + 8, halfW - 155);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8C0000';
    ctx.font = '800 13px sans-serif';
    ctx.fillText(ar.val, avgX + halfW - 20, ay + 8, 125);

    ay += 28;
  });

  y += 198;

  const drawTableHeader = (sectionTitle = null) => {
    if (sectionTitle) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#260000';
      ctx.font = '800 17px sans-serif';
      ctx.fillText(sectionTitle, leftEdge, y + 14);
      y += 28;
    }
    drawRoundedRect(ctx, leftEdge, y, contentWidth, 36, 8, '#FAF6F5', '#EFE4E4');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C0000';
    ctx.font = '800 11px sans-serif';
    ctx.fillText('NO. NOTA', colNotaX, y + 22);
    ctx.fillText('WAKTU', colWaktuX, y + 22);
    ctx.fillText('PELANGGAN / KENDARAAN', colCustX, y + 22);
    ctx.fillText('LAYANAN', colSvcX, y + 22);
    ctx.fillText('METODE', colMethodX, y + 22);
    ctx.textAlign = 'right';
    ctx.fillText('NOMINAL', colNominalRightX, y + 22);
    y += 44;
  };

  // 4A. TABEL 1: Rincian Transaksi (Urutan Tertinggi ke Terendah)
  ensureSpace(95);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 17px sans-serif';
  ctx.fillText(`Rincian Transaksi (${periodText}) — Urutan Tertinggi ke Terendah`, leftEdge, y + 14);
  y += 28;

  drawTableHeader();

  sortedTransactions.forEach((trx, idx) => {
    ctx.font = '700 12px sans-serif';
    const custLines = wrapCanvasText(ctx, `${trx.pelanggan} · ${trx.kendaraan}`, colCustW);

    ctx.font = '600 12px sans-serif';
    const svcLines = wrapCanvasText(ctx, trx.layanan, colSvcW);

    ctx.font = '700 12px sans-serif';
    const methodText = `${trx.metode} (${trx.status})`;
    const methodLines = wrapCanvasText(ctx, methodText, colMethodW);

    const maxLines = Math.max(custLines.length, svcLines.length, methodLines.length, 1);
    const lineStep = 17;
    const textBlockH = maxLines * lineStep;
    const totalRowH = textBlockH + 14;

    if (y + totalRowH > bottomLimit) {
      startNewPage();
      drawTableHeader(`Rincian Transaksi (${periodText}) — Tertinggi ke Terendah (Lanjutan)`);
    }

    if (idx === 0) {
      drawRoundedRect(ctx, leftEdge - 4, y - 6, contentWidth + 8, textBlockH + 8, 8, '#FFFDF2');
    }

    const baseTextY = y + 12;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C0000';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(trx.nota, colNotaX, baseTextY);

    ctx.fillStyle = '#6B7280';
    ctx.font = '600 12px sans-serif';
    ctx.fillText(trx.waktu, colWaktuX, baseTextY);

    ctx.fillStyle = '#260000';
    ctx.font = '700 12px sans-serif';
    custLines.forEach((line, lIdx) => {
      ctx.fillText(line, colCustX, baseTextY + lIdx * lineStep);
    });

    ctx.fillStyle = '#374151';
    ctx.font = '600 12px sans-serif';
    svcLines.forEach((line, lIdx) => {
      ctx.fillText(line, colSvcX, baseTextY + lIdx * lineStep);
    });

    ctx.fillStyle = '#260000';
    ctx.font = '700 12px sans-serif';
    methodLines.forEach((line, lIdx) => {
      ctx.fillText(line, colMethodX, baseTextY + lIdx * lineStep);
    });

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#8C0000' : '#260000';
    ctx.font = '800 13px sans-serif';
    ctx.fillText(formatRupiah(trx.total), colNominalRightX, baseTextY);

    y += textBlockH + 4;
    ctx.strokeStyle = '#F3F4F6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftEdge, y);
    ctx.lineTo(rightEdge, y);
    ctx.stroke();
    y += 10;
  });

  y += 16;

  // 4B. TABEL 2: Rincian Transaksi per Metode Pembayaran
  ensureSpace(95);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#260000';
  ctx.font = '800 17px sans-serif';
  ctx.fillText(`Rincian Transaksi per Metode Pembayaran (${periodText})`, leftEdge, y + 14);
  y += 30;

  groupedByMethod.forEach((group) => {
    ensureSpace(84);

    drawRoundedRect(ctx, leftEdge, y, contentWidth, 34, 8, '#FAF6F5', '#EFE4E4');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C0000';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(`${group.method} (${group.items.length} nota)`, colNotaX, y + 21);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#260000';
    ctx.font = '800 12px sans-serif';
    ctx.fillText(`Subtotal: ${formatRupiah(group.subtotal)}`, colNominalRightX, y + 21);
    y += 40;

    if (group.items.length === 0) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = '600 12px sans-serif';
      ctx.fillText('Tidak ada transaksi pada metode ini.', colNotaX, y + 14);
      y += 32;
      return;
    }

    group.items.forEach((trx) => {
      ctx.font = '700 12px sans-serif';
      const custLines = wrapCanvasText(ctx, `${trx.pelanggan} · ${trx.kendaraan}`, colCustW);

      ctx.font = '600 12px sans-serif';
      const svcLines = wrapCanvasText(ctx, trx.layanan, colSvcW);
      const statusLines = wrapCanvasText(ctx, trx.status, colMethodW);

      const maxLines = Math.max(custLines.length, svcLines.length, statusLines.length, 1);
      const lineStep = 17;
      const textBlockH = maxLines * lineStep;
      const totalRowH = textBlockH + 14;

      if (y + totalRowH > bottomLimit) {
        startNewPage();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#260000';
        ctx.font = '800 17px sans-serif';
        ctx.fillText(
          `Rincian Transaksi per Metode Pembayaran (${group.method} — Lanjutan)`,
          leftEdge,
          y + 14
        );
        y += 30;
      }

      const baseTextY = y + 12;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8C0000';
      ctx.font = '800 12px sans-serif';
      ctx.fillText(trx.nota, colNotaX, baseTextY);

      ctx.fillStyle = '#6B7280';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(trx.waktu, colWaktuX, baseTextY);

      ctx.fillStyle = '#260000';
      ctx.font = '700 12px sans-serif';
      custLines.forEach((line, lIdx) => {
        ctx.fillText(line, colCustX, baseTextY + lIdx * lineStep);
      });

      ctx.fillStyle = '#374151';
      ctx.font = '600 12px sans-serif';
      svcLines.forEach((line, lIdx) => {
        ctx.fillText(line, colSvcX, baseTextY + lIdx * lineStep);
      });

      ctx.fillStyle = '#6B7280';
      ctx.font = '600 12px sans-serif';
      statusLines.forEach((line, lIdx) => {
        ctx.fillText(line, colMethodX, baseTextY + lIdx * lineStep);
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = '#260000';
      ctx.font = '800 13px sans-serif';
      ctx.fillText(formatRupiah(trx.total), colNominalRightX, baseTextY);

      y += textBlockH + 4;
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftEdge, y);
      ctx.lineTo(rightEdge, y);
      ctx.stroke();
      y += 10;
    });

    y += 10;
  });

  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pCtx = canvas.getContext('2d');
    pCtx.save();
    pCtx.scale(RENDER_SCALE, RENDER_SCALE);
    drawCanvasFooter(
      pCtx,
      width,
      height,
      printedBy,
      paperSize,
      orientation,
      idx + 1,
      totalPages
    );
    pCtx.restore();
  });

  return pages;
}

function buildStyledPdfBlobFromCanvases(canvases, paperSize, orientation) {
  const isLandscape = orientation === 'Landscape';
  const [ptW, ptH] =
    paperSize === 'Letter'
      ? isLandscape
        ? [792, 612]
        : [612, 792]
      : isLandscape
        ? [842, 595]
        : [595, 842];

  const encoder = new TextEncoder();
  const chunks = [];
  let byteLength = 0;

  const pushStr = (s) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const pageCount = canvases.length;
  const catalogId = 1;
  const pagesId = 2;

  const pageIds = [];
  const imgIds = [];
  const contentIds = [];
  let nextId = 3;

  for (let i = 0; i < pageCount; i += 1) {
    pageIds.push(nextId++);
    imgIds.push(nextId++);
    contentIds.push(nextId++);
  }

  const totalObjects = nextId - 1;
  const offsets = new Array(totalObjects + 1).fill(0);

  const startObj = (id) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };

  pushStr('%PDF-1.4\n');

  startObj(catalogId);
  pushStr(`<< /Type /Catalog /Pages ${pagesId} 0 R >>\nendobj\n`);

  startObj(pagesId);
  pushStr(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );

  for (let i = 0; i < pageCount; i += 1) {
    const c = canvases[i];
    const dataUrl = c.toDataURL('image/jpeg', 0.98);
    const base64 = dataUrl.split(',')[1];
    const binaryStr = atob(base64);
    const imgBytes = new Uint8Array(binaryStr.length);
    for (let j = 0; j < binaryStr.length; j += 1) {
      imgBytes[j] = binaryStr.charCodeAt(j);
    }

    const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im${i + 1} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    startObj(pageIds[i]);
    pushStr(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im${i + 1} ${imgIds[i]} 0 R >> >> /Contents ${contentIds[i]} 0 R >>\nendobj\n`
    );

    startObj(imgIds[i]);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    pushBytes(imgBytes);
    pushStr('\nendstream\nendobj\n');

    startObj(contentIds[i]);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream\nendobj\n');
  }

  const xrefStart = byteLength;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id += 1) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );
  return new Blob(chunks, { type: 'application/pdf' });
}

function ReportHeaderBanner({ activePeriodText, todayReadable }) {
  return (
    <div className="bg-white px-6 pt-5 pb-4 border-b-[3px] border-[#8C0000]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            style={{ backgroundColor: '#8C0000', color: '#FFE100' }}
            className="w-11 h-11 rounded-xl bg-[#8C0000] text-[#FFE100] font-black text-xl flex items-center justify-center shrink-0"
          >
            M
          </div>
          <div>
            <h4 className="text-lg font-black text-[#8C0000] leading-tight">Mandalika Motor</h4>
            <p className="text-xs font-bold text-[#260000] mt-0.5">Laporan Transaksi</p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#8C0000] block">
            PERIODE
          </span>
          <p className="text-xs font-extrabold text-[#260000] mt-0.5">{activePeriodText}</p>
          <p className="text-[10px] text-gray-500 mt-0.5">Dicetak {todayReadable}</p>
        </div>
      </div>
    </div>
  );
}

function ReportSummarySection({
  previewData,
  previewPayments,
  includeKpi,
  includeChart,
  includeCategory,
}) {
  const maxChartVal = Math.max(...previewData.chart.map((c) => c.nilai), 1);

  return (
    <div className="p-5 space-y-4 text-xs">
      {includeKpi && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
            <p className="text-[10px] text-gray-500 font-semibold">Total Pendapatan</p>
            <p className="text-sm font-black text-[#8C0000] mt-1">
              {formatRupiah(previewData.omzet)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
            <p className="text-[10px] text-gray-500 font-semibold">Jumlah Transaksi</p>
            <p className="text-sm font-black text-[#260000] mt-1">{previewData.totalTrx}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
            <p className="text-[10px] text-gray-500 font-semibold">Rata-rata / Transaksi</p>
            <p className="text-sm font-black text-[#260000] mt-1">
              {formatRupiah(previewData.rataRata)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
            <p className="text-[10px] text-gray-500 font-semibold">Transaksi Tertinggi</p>
            <p className="text-sm font-black text-[#260000] mt-1">
              {formatRupiah(previewData.tertinggi)}
            </p>
          </div>
        </div>
      )}

      {(includeChart || includeCategory) && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
          {includeChart && (
            <div
              className={`${
                includeCategory ? 'md:col-span-7' : 'md:col-span-12'
              } bg-white rounded-xl border border-gray-100 p-3.5 space-y-2`}
            >
              <h5 className="text-xs font-extrabold text-[#260000]">
                Pendapatan Harian ({previewData.label})
              </h5>
              <div
                style={{ height: '124px' }}
                className="flex items-end gap-1.5 pt-4 px-2.5 pb-1 bg-[#FBF8F8] rounded-xl"
              >
                {previewData.chart.map((bar, i) => {
                  const barPx = Math.max(14, Math.round((bar.nilai / maxChartVal) * 76));
                  const isHighlight = i === previewData.chart.length - 1;
                  return (
                    <div
                      key={i}
                      style={{ height: '100%' }}
                      className="flex-1 flex flex-col items-center justify-end gap-1"
                    >
                      <div
                        style={{
                          height: `${barPx}px`,
                          backgroundColor: isHighlight ? '#FFE100' : '#8C0000',
                        }}
                        className="w-full rounded-t"
                      />
                      <span className="text-[9px] text-gray-500 font-semibold leading-none">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {includeCategory && (
            <div
              className={`${
                includeChart ? 'md:col-span-5' : 'md:col-span-12'
              } bg-white rounded-xl border border-gray-100 p-3.5 space-y-2`}
            >
              <h5 className="text-xs font-extrabold text-[#260000]">Rincian per Kategori</h5>
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="text-[#8C0000] border-b border-gray-100 font-bold">
                    <th className="py-1">KATEGORI</th>
                    <th className="py-1">PORSI</th>
                    <th className="py-1 text-right">PENDAPATAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  <tr>
                    <td className="py-2 font-bold text-[#260000]">Servis</td>
                    <td className="py-2 text-gray-500">58%</td>
                    <td className="py-2 text-right font-extrabold text-[#260000]">
                      {formatRupiah(Math.round(previewData.omzet * 0.58))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-bold text-[#260000]">Suku cadang</td>
                    <td className="py-2 text-gray-500">27%</td>
                    <td className="py-2 text-right font-extrabold text-[#260000]">
                      {formatRupiah(Math.round(previewData.omzet * 0.27))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-bold text-[#260000]">Oli</td>
                    <td className="py-2 text-gray-500">15%</td>
                    <td className="py-2 text-right font-extrabold text-[#260000]">
                      {formatRupiah(Math.round(previewData.omzet * 0.15))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {includeCategory && (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
          <h5 className="text-xs font-extrabold text-[#260000]">Rincian per Metode Pembayaran</h5>
          <div className="space-y-2.5">
            {previewPayments.map((pm) => {
              const hexFill = pm.color.includes('FFE100')
                ? '#FFE100'
                : pm.color.includes('260000')
                  ? '#260000'
                  : '#8C0000';
              return (
                <div
                  key={pm.nama}
                  className="grid grid-cols-12 items-center gap-2 text-[11px]"
                >
                  <span className="col-span-3 font-bold text-[#260000]">{pm.nama}</span>
                  <div className="col-span-4 h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      style={{
                        width: `${pm.persen}%`,
                        backgroundColor: hexFill,
                      }}
                      className="h-full rounded-full"
                    />
                  </div>
                  <span className="col-span-5 text-right font-bold text-[#260000] whitespace-nowrap">
                    {pm.persen}% ({pm.trx} trx) · {formatRupiah(pm.nominal)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportTransactionsSection({ previewData, activePeriodText }) {
  const sorted = [...(previewData.transactions || [])].sort((a, b) => b.total - a.total);
  const grouped = groupTransactionsByMethod(previewData.transactions || []);

  return (
    <div className="p-5 space-y-5 text-xs">
      <div className="space-y-2">
        <h5 className="text-xs font-extrabold text-[#260000]">
          1. Rincian Transaksi ({activePeriodText}) — Tertinggi ke Terendah
        </h5>
        <table className="w-full text-left text-[11px]">
          <thead>
            <tr className="border-b border-gray-200 text-gray-500">
              <th className="py-2 pr-2">No. Nota</th>
              <th className="py-2 px-2">Pelanggan</th>
              <th className="py-2 px-2">Layanan</th>
              <th className="py-2 px-2">Metode</th>
              <th className="py-2 pl-2 text-right whitespace-nowrap">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sorted.map((trx) => (
              <tr key={trx.nota}>
                <td className="py-2 pr-2 font-bold text-[#260000] whitespace-nowrap">{trx.nota}</td>
                <td className="py-2 px-2 text-gray-700">{trx.pelanggan}</td>
                <td className="py-2 px-2 text-gray-600">{trx.layanan}</td>
                <td className="py-2 px-2 font-semibold">{trx.metode}</td>
                <td className="py-2 pl-2 text-right font-extrabold text-[#8C0000] whitespace-nowrap">
                  {formatRupiah(trx.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        <h5 className="text-xs font-extrabold text-[#260000]">
          2. Rincian Transaksi per Metode Pembayaran ({activePeriodText})
        </h5>
        {grouped.map((group) => (
          <div
            key={group.method}
            className="rounded-xl border border-gray-100 bg-[#FAF6F5]/60 p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 font-extrabold text-[#260000]">
              <span>
                {group.method} ({group.items.length} nota)
              </span>
              <span className="text-[#8C0000] whitespace-nowrap">
                {formatRupiah(group.subtotal)}
              </span>
            </div>
            {group.items.map((trx) => (
              <div
                key={trx.nota}
                className="flex items-center justify-between gap-3 text-[11px] text-gray-600 border-t border-gray-100 pt-1.5"
              >
                <span>
                  <strong className="text-[#260000]">{trx.nota}</strong> · {trx.pelanggan} —{' '}
                  {trx.layanan}
                </span>
                <span className="font-bold text-[#260000] whitespace-nowrap">
                  {formatRupiah(trx.total)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportFooterBar({ userName, paperSize, orientation, pageNumber, totalPages }) {
  return (
    <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
      <span>
        Dicetak oleh {userName || 'Kasir Mandalika'} · Mandalika Motor ({paperSize} - {orientation})
      </span>
      <span>
        Halaman {pageNumber} / {totalPages}
      </span>
    </div>
  );
}

export default function LaporanTransaksi() {
  const user = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem('user')) || {
          username: 'kasir_mandalika',
          name: 'Kasir Mandalika',
          role: 'kasir',
        }
      );
    } catch {
      return {
        username: 'kasir_mandalika',
        name: 'Kasir Mandalika',
        role: 'kasir',
      };
    }
  })();

  const displayName = user.username || user.name || 'Kasir Mandalika';
  const isOwner = user.role === 'owner';

  const todayISO = new Date().toISOString().split('T')[0];
  const todayReadable = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const [activeKpi, setActiveKpi] = useState('pendapatan');
  const [trxSearch, setTrxSearch] = useState('');
  const [trxStatusFilter, setTrxStatusFilter] = useState('Semua');

  const [period, setPeriod] = useState('harian');
  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState(todayISO);

  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfPeriod, setPdfPeriod] = useState(isOwner ? 'bulanan' : 'harian');
  const [pdfStartDate, setPdfStartDate] = useState(todayISO);
  const [pdfEndDate, setPdfEndDate] = useState(todayISO);
  const [includeKpi, setIncludeKpi] = useState(true);
  const [includeChart, setIncludeChart] = useState(true);
  const [includeCategory, setIncludeCategory] = useState(true);
  const [includeAllNotes, setIncludeAllNotes] = useState(false);
  const [paperSize, setPaperSize] = useState('A4');
  const [orientation, setOrientation] = useState('Portrait');
  const [viewerZoom, setViewerZoom] = useState(100);
  const [viewerPage, setViewerPage] = useState(1);

  const activePeriodKey = isOwner ? (period === 'custom' ? 'bulanan' : period) : 'harian';
  const currentData = DATA_BY_PERIOD[activePeriodKey];

  const previewPeriodKey = isOwner
    ? pdfPeriod === 'custom'
      ? 'bulanan'
      : pdfPeriod
    : 'harian';
  const previewData = DATA_BY_PERIOD[previewPeriodKey];

  const getPaymentBreakdown = (data) => {
    const qrisTrx = Math.round(data.totalTrx * 0.52);
    const tunaiTrx = Math.round(data.totalTrx * 0.31);
    const vaTrx = Math.max(1, data.totalTrx - qrisTrx - tunaiTrx);

    const qrisNominal = Math.round(data.omzet * 0.52);
    const tunaiNominal = Math.round(data.omzet * 0.31);
    const vaNominal = Math.max(0, data.omzet - qrisNominal - tunaiNominal);

    return [
      {
        nama: 'QRIS',
        persen: 52,
        trx: qrisTrx,
        nominal: qrisNominal,
        color: 'bg-[#8C0000]',
        barWidth: 'w-[78%]',
      },
      {
        nama: 'Tunai',
        persen: 31,
        trx: tunaiTrx,
        nominal: tunaiNominal,
        color: 'bg-[#FFE100]',
        barWidth: 'w-[52%]',
      },
      {
        nama: 'Virtual Account',
        persen: 17,
        trx: vaTrx,
        nominal: vaNominal,
        color: 'bg-[#260000]',
        barWidth: 'w-[30%]',
      },
    ];
  };

  const currentPayments = getPaymentBreakdown(currentData);
  const previewPayments = getPaymentBreakdown(previewData);

  const activePeriodText = !isOwner
    ? todayReadable
    : pdfPeriod === 'custom'
      ? `${pdfStartDate} s/d ${pdfEndDate}`
      : previewData.label;

  const totalViewerPages = includeAllNotes ? 2 : 1;
  const currentViewerPage = Math.min(viewerPage, totalViewerPages);

  const estimatedPdfSize = useMemo(() => {
    let kb = 280;
    if (includeKpi) kb += 50;
    if (includeChart) kb += 65;
    if (includeCategory) kb += 45;
    if (includeAllNotes) kb += 95;
    return `± ${kb} KB`;
  }, [includeKpi, includeChart, includeCategory, includeAllNotes]);

  const kpiCards = [
    {
      id: 'pendapatan',
      title: `Total Pendapatan (${currentData.label})`,
      value: formatRupiah(currentData.omzet),
      subtitle: currentData.pertumbuhan,
      subtitleActive: 'text-green-300',
      subtitleInactive: 'text-green-600',
      icon: Wallet,
    },
    {
      id: 'transaksi',
      title: 'Jumlah Transaksi',
      value: `${currentData.totalTrx} Nota`,
      subtitle: `${currentData.lunasTrx} lunas · ${currentData.menungguTrx} menunggu`,
      subtitleActive: 'text-gray-200',
      subtitleInactive: 'text-gray-400',
      icon: Receipt,
    },
    {
      id: 'rata_rata',
      title: 'Rata-rata / Transaksi',
      value: formatRupiah(currentData.rataRata),
      subtitle: 'Jasa servis + suku cadang',
      subtitleActive: 'text-gray-200',
      subtitleInactive: 'text-gray-400',
      icon: TrendingUp,
    },
    {
      id: 'tertinggi',
      title: 'Transaksi Tertinggi',
      value: formatRupiah(currentData.tertinggi),
      subtitle: currentData.ketTertinggi,
      subtitleActive: 'text-[#FFE100]',
      subtitleInactive: 'text-gray-400',
      icon: Award,
    },
  ];

  const filteredTrxList = currentData.transactions.filter((t) => {
    const matchStatus = trxStatusFilter === 'Semua' || t.status === trxStatusFilter;
    const matchSearch =
      t.nota.toLowerCase().includes(trxSearch.toLowerCase()) ||
      t.pelanggan.toLowerCase().includes(trxSearch.toLowerCase()) ||
      t.layanan.toLowerCase().includes(trxSearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  const sortedHighestTrx = [...currentData.transactions].sort((a, b) => b.total - a.total);

  const handleDirectPrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const cashierDailyData = DATA_BY_PERIOD.harian;
    const targetData = !isOwner ? cashierDailyData : previewData;
    const targetPayments = getPaymentBreakdown(targetData);
    const targetPeriodText = !isOwner ? todayReadable : activePeriodText;

    const pageCanvases = buildFullCashierReportCanvases({
      periodText: targetPeriodText,
      printedDateText: todayReadable,
      printedBy: displayName,
      paperSize,
      orientation,
      data: targetData,
      payments: targetPayments,
    });

    const blob = buildStyledPdfBlobFromCanvases(pageCanvases, paperSize, orientation);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slugPeriod = targetPeriodText
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = `laporan-transaksi-kasir-${slugPeriod || 'hari-ini'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  const openPreviewModal = () => {
    setPdfPeriod(isOwner ? period : 'harian');
    setViewerPage(1);
    setViewerZoom(100);
    setIsPdfModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Laporan Transaksi</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            {isOwner
              ? 'Klik salah satu kartu ringkasan di bawah untuk melihat rincian detail laporannya'
              : `Laporan shift harian kasir (berlaku khusus tanggal ${todayReadable})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isOwner ? (
            <div className="inline-flex bg-white p-1 rounded-full border border-gray-200 shadow-2xs">
              {[
                { id: 'harian', label: 'Harian' },
                { id: 'mingguan', label: 'Mingguan' },
                { id: 'bulanan', label: 'Bulanan' },
                { id: 'custom', label: 'Rentang Tanggal' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setPeriod(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    period === tab.id
                      ? 'bg-[#260000] text-[#FFE100]'
                      : 'text-gray-600 hover:text-[#260000]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-bold text-[#260000]">
              <Lock size={13} className="text-[#8C0000]" />
              <span>Periode Terkunci: Hari Ini ({todayReadable})</span>
            </div>
          )}

          <button
            type="button"
            onClick={openPreviewModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer"
          >
            <Eye size={16} />
            <span>Preview &amp; Unduh PDF</span>
          </button>
        </div>
      </div>

      {isOwner && period === 'custom' && (
        <div className="bg-white p-4 rounded-2xl border border-gray-200 flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold text-[#260000]">Pilih Rentang Tanggal:</span>
          <CustomDatePicker value={startDate} onChange={setStartDate} size="sm" />
          <span className="text-xs font-bold text-gray-400">s/d</span>
          <CustomDatePicker value={endDate} onChange={setEndDate} size="sm" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isSelected = activeKpi === card.id;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveKpi(card.id)}
              className={`text-left p-5 rounded-2xl transition-all duration-200 cursor-pointer border ${
                isSelected
                  ? 'bg-[#8C0000] text-white border-[#8C0000] shadow-md -translate-y-0.5'
                  : 'bg-white text-[#260000] border-gray-100 shadow-sm hover:border-[#8C0000]/40 hover:shadow'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-gray-200' : 'text-gray-500'
                  }`}
                >
                  {card.title}
                </p>
                <Icon
                  size={18}
                  className={isSelected ? 'text-[#FFE100]' : 'text-[#8C0000]'}
                />
              </div>

              <p
                className={`text-2xl font-black mt-2 ${
                  isSelected ? 'text-[#FFE100]' : 'text-[#260000]'
                }`}
              >
                {card.value}
              </p>

              <p
                className={`text-[11px] mt-1.5 font-semibold ${
                  isSelected ? card.subtitleActive : card.subtitleInactive
                }`}
              >
                {card.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {activeKpi === 'pendapatan' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="font-extrabold text-[#260000] text-base">
              Grafik Pendapatan ({currentData.label})
            </h3>
            <p className="text-xs text-gray-400 mb-4">Dalam rupiah</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentData.chart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) =>
                      val >= 1000000 ? `${(val / 1000000).toFixed(1)}jt` : `${val / 1000}rb`
                    }
                  />
                  <Tooltip
                    content={<ExactNominalTooltip />}
                    cursor={{ fill: '#8C0000', fillOpacity: 0.08, radius: 10 }}
                  />
                  <Bar dataKey="nilai" radius={[8, 8, 0, 0]}>
                    {currentData.chart.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx === currentData.chart.length - 1 ? '#FFE100' : '#8C0000'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-5">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base mb-3">
                Rincian per Kategori
              </h3>
              <div className="space-y-3 text-xs sm:text-sm">
                {[
                  { nama: 'Jasa Servis', nominal: Math.round(currentData.omzet * 0.58) },
                  { nama: 'Suku Cadang', nominal: Math.round(currentData.omzet * 0.27) },
                  { nama: 'Oli & Cairan', nominal: Math.round(currentData.omzet * 0.15) },
                ].map((kat) => (
                  <div
                    key={kat.nama}
                    className="flex items-center justify-between py-2 border-b border-gray-100"
                  >
                    <span className="font-bold text-[#260000]">{kat.nama}</span>
                    <span className="font-extrabold text-[#8C0000]">
                      {formatRupiah(kat.nominal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-extrabold text-[#260000] text-base mb-3">Metode Pembayaran</h3>
              <div className="space-y-3 text-xs">
                {currentPayments.map((m) => (
                  <div key={m.nama}>
                    <div className="flex justify-between font-bold mb-1">
                      <span>
                        {m.nama} <span className="text-gray-400 font-normal">({m.trx} trx)</span>
                      </span>
                      <span className="text-[#8C0000]">{formatRupiah(m.nominal)}</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full ${m.color} ${m.barWidth}`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeKpi === 'transaksi' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-semibold">Nota Lunas</p>
                <p className="text-xl font-black text-green-700 mt-0.5">
                  {currentData.lunasTrx} Nota
                </p>
              </div>
              <CheckCircle2 size={24} className="text-green-600" />
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-semibold">Menunggu Pembayaran</p>
                <p className="text-xl font-black text-amber-700 mt-0.5">
                  {currentData.menungguTrx} Nota
                </p>
              </div>
              <Clock size={24} className="text-amber-500" />
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 font-semibold">Nota Dibatalkan</p>
                <p className="text-xl font-black text-red-700 mt-0.5">
                  {currentData.batalTrx} Nota
                </p>
              </div>
              <X size={24} className="text-red-500" />
            </div>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">
                  Detail Nota Transaksi ({currentData.label})
                </h3>
                <p className="text-xs text-gray-400">
                  Menampilkan rincian transaksi dari total {currentData.totalTrx} nota
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={trxSearch}
                    onChange={(e) => setTrxSearch(e.target.value)}
                    placeholder="Cari nota atau pelanggan"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#FBF8F8] border border-gray-200 rounded-full outline-none focus:border-[#8C0000]"
                  />
                </div>

                {['Semua', 'Lunas', 'Menunggu'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTrxStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      trxStatusFilter === st
                        ? 'bg-[#260000] text-[#FFE100]'
                        : 'bg-[#FBF8F8] text-[#260000] hover:bg-gray-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                    <th className="py-3 pr-3">No. Nota</th>
                    <th className="py-3 px-3">Waktu</th>
                    <th className="py-3 px-3">Pelanggan &amp; Kendaraan</th>
                    <th className="py-3 px-3">Rincian Layanan</th>
                    <th className="py-3 px-3">Metode</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredTrxList.map((trx) => (
                    <tr key={trx.nota} className="hover:bg-gray-50/80 transition">
                      <td className="py-3 pr-3 font-extrabold text-[#8C0000] whitespace-nowrap">
                        {trx.nota}
                      </td>
                      <td className="py-3 px-3 text-xs text-gray-500 whitespace-nowrap">
                        {trx.waktu}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-[#260000]">{trx.pelanggan}</p>
                        <p className="text-[11px] text-gray-400">{trx.kendaraan}</p>
                      </td>
                      <td className="py-3 px-3 text-xs text-gray-600">{trx.layanan}</td>
                      <td className="py-3 px-3 font-bold text-xs text-[#260000]">{trx.metode}</td>
                      <td className="py-3 px-3 text-right font-extrabold text-[#260000] whitespace-nowrap">
                        {formatRupiah(trx.total)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold ${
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

      {activeKpi === 'rata_rata' && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-5">
          <div>
            <h3 className="font-extrabold text-[#260000] text-base">
              Analisis Rata-rata Nilai Transaksi ({currentData.label})
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Perbandingan rata-rata belanja pelanggan berdasarkan jenis pekerjaan bengkel
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#FBF8F8] border border-gray-100 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">Servis Rutin / Ringan</span>
                <Wrench size={16} className="text-[#8C0000]" />
              </div>
              <p className="text-xl font-black text-[#260000]">
                {formatRupiah(currentData.rataServisRingan)}
              </p>
              <p className="text-[11px] text-gray-400">
                Ganti oli, busi, penyetelan rem &amp; rantai
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBF8F8] border border-gray-100 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">Suku Cadang &amp; Oli</span>
                <Receipt size={16} className="text-[#8C0000]" />
              </div>
              <p className="text-xl font-black text-[#260000]">
                {formatRupiah(currentData.rataSparepart)}
              </p>
              <p className="text-[11px] text-gray-400">
                Pembelian sparepart &amp; cairan tanpa turun mesin
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#8C0000] text-white space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-200">Servis Besar / Overhaul</span>
                <TrendingUp size={16} className="text-[#FFE100]" />
              </div>
              <p className="text-xl font-black text-[#FFE100]">
                {formatRupiah(currentData.rataServisBesar)}
              </p>
              <p className="text-[11px] text-gray-200">
                Perbaikan mesin penuh, CVT &amp; penggantian part utama
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFFDF2] border border-[#FFE100] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#260000]">
              Rumus Perhitungan: Total Pendapatan ({formatRupiah(currentData.omzet)}) ÷{' '}
              {currentData.totalTrx} Nota
            </span>
            <span className="font-black text-[#8C0000]">
              = {formatRupiah(currentData.rataRata)} / transaksi
            </span>
          </div>
        </div>
      )}

      {activeKpi === 'tertinggi' && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">
                Peringkat Transaksi Nilai Tertinggi ({currentData.label})
              </h3>
              <p className="text-xs text-gray-400">
                Diurutkan dari nominal nota terbesar pada periode yang dipilih
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-[#FFE100] text-[#260000] font-extrabold text-xs">
              Puncak: {formatRupiah(currentData.tertinggi)}
            </span>
          </div>

          <div className="space-y-3">
            {sortedHighestTrx.map((item, idx) => (
              <div
                key={item.nota}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  idx === 0
                    ? 'bg-[#FFFDF2] border-[#FFE100]'
                    : 'bg-[#FBF8F8] border-gray-100'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#8C0000] text-[#FFE100]'
                        : 'bg-white text-[#260000] border border-gray-200'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-xs text-[#8C0000]">{item.nota}</span>
                      <span className="text-xs text-gray-400">• {item.waktu}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white text-[11px] font-bold text-[#260000] border border-gray-200">
                        {item.metode}
                      </span>
                    </div>
                    <p className="font-extrabold text-sm text-[#260000] mt-1">
                      {item.pelanggan}{' '}
                      <span className="font-normal text-xs text-gray-500">({item.kendaraan})</span>
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      Layanan: <span className="font-semibold">{item.layanan}</span>
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="text-lg font-black text-[#8C0000]">{formatRupiah(item.total)}</p>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      item.status === 'Lunas'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isPdfModalOpen && (
        <div className="print-reset-wrapper fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#FAF6F5] w-full max-w-6xl rounded-3xl shadow-2xl overflow-hidden my-auto">
            <div className="bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-[#8C0000] flex items-center justify-center shrink-0">
                  <Eye size={20} strokeWidth={2.3} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#260000] leading-tight">
                    Preview Laporan Transaksi
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Tinjau hasil laporan sebelum diunduh atau dicetak
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPdfModalOpen(false)}
                aria-label="Tutup preview"
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition cursor-pointer outline-none"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl p-4 shadow-2xs border border-gray-100 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 pb-1">
                    <Receipt size={15} className="text-[#8C0000]" />
                    <h4 className="font-extrabold text-[#260000] text-sm">Informasi Laporan</h4>
                  </div>

                  <div className="flex items-center justify-between py-1 border-b border-gray-50">
                    <span className="text-gray-400">Jenis Laporan</span>
                    <span className="font-bold text-[#260000]">: Laporan Transaksi</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-gray-50">
                    <span className="text-gray-400">Periode</span>
                    <span className="font-bold text-[#260000]">: {activePeriodText}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-gray-50">
                    <span className="text-gray-400">Ukuran</span>
                    <span className="font-bold text-[#260000]">
                      : {paperSize} ({orientation})
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-gray-400">Perkiraan Ukuran</span>
                    <span className="font-bold text-[#260000]">: {estimatedPdfSize}</span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-2xs border border-gray-100 space-y-3 text-xs">
                  <h4 className="font-extrabold text-[#260000] text-sm">Periode &amp; Format</h4>

                  {isOwner ? (
                    <div className="grid grid-cols-4 bg-[#F5F1F1] p-1 rounded-full font-bold">
                      {[
                        { id: 'harian', label: 'Hari' },
                        { id: 'mingguan', label: 'Minggu' },
                        { id: 'bulanan', label: 'Bulan' },
                        { id: 'custom', label: 'Rentang' },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPdfPeriod(p.id)}
                          className={`py-1.5 rounded-full transition cursor-pointer ${
                            pdfPeriod === p.id
                              ? 'bg-[#FFE100] text-[#260000] shadow-2xs'
                              : 'text-gray-500'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-bold text-amber-900 flex items-center gap-2">
                      <Lock size={13} className="shrink-0" />
                      <span>Terkunci: {todayReadable}</span>
                    </div>
                  )}

                  {isOwner && pdfPeriod === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <CustomDatePicker
                        value={pdfStartDate}
                        onChange={(val) => {
                          setPdfStartDate(val);
                          setPdfPeriod('custom');
                        }}
                        size="sm"
                        className="w-full"
                      />
                      <CustomDatePicker
                        value={pdfEndDate}
                        onChange={(val) => {
                          setPdfEndDate(val);
                          setPdfPeriod('custom');
                        }}
                        size="sm"
                        align="right"
                        className="w-full"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    {['A4', 'Letter'].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPaperSize(size)}
                        className={`py-1.5 rounded-full font-bold transition cursor-pointer ${
                          paperSize === size
                            ? 'bg-[#260000] text-white'
                            : 'bg-[#F5F1F1] text-gray-600'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                    {['Portrait', 'Landscape'].map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => setOrientation(ori)}
                        className={`py-1.5 rounded-full font-bold transition cursor-pointer ${
                          orientation === ori
                            ? 'bg-[#260000] text-white'
                            : 'bg-[#F5F1F1] text-gray-600'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-2xs border border-gray-100 space-y-2.5 text-xs">
                  <h4 className="font-extrabold text-[#260000] text-sm">Opsi Tampilan</h4>

                  {[
                    {
                      label: 'Ringkasan & KPI',
                      state: includeKpi,
                      setter: setIncludeKpi,
                    },
                    {
                      label: 'Grafik pendapatan harian',
                      state: includeChart,
                      setter: setIncludeChart,
                    },
                    {
                      label: 'Rincian per kategori & metode',
                      state: includeCategory,
                      setter: setIncludeCategory,
                    },
                    {
                      label: 'Daftar semua transaksi',
                      state: includeAllNotes,
                      setter: (nextVal) => {
                        setIncludeAllNotes(nextVal);
                        if (!nextVal) setViewerPage(1);
                      },
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      onClick={() => item.setter(!item.state)}
                      className="flex items-center justify-between gap-3 py-1 cursor-pointer"
                    >
                      <span className="font-semibold text-[#260000]">{item.label}</span>
                      <div
                        className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                          item.state ? 'bg-green-500' : 'bg-gray-200'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white shadow-2xs transition-transform ${
                            item.state ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>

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
                    onClick={() => setIsPdfModalOpen(false)}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-[#260000] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer outline-none"
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-8 bg-[#C9C9C9] rounded-2xl overflow-hidden border border-gray-300/80 shadow-inner">
                <div className="bg-[#525659] text-white px-4 py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentViewerPage <= 1}
                      onClick={() => setViewerPage((p) => Math.max(1, p - 1))}
                      className="p-1 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer outline-none"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="px-2 py-0.5 rounded bg-black/30 font-mono font-bold">
                      {currentViewerPage}
                    </span>
                    <span className="text-gray-300">/ {totalViewerPages}</span>
                    <button
                      type="button"
                      disabled={currentViewerPage >= totalViewerPages}
                      onClick={() => setViewerPage((p) => Math.min(totalViewerPages, p + 1))}
                      className="p-1 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer outline-none"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewerZoom((z) => Math.max(75, z - 10))}
                      className="p-1 rounded hover:bg-white/15 cursor-pointer outline-none"
                      title="Perkecil"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="px-2.5 py-0.5 rounded bg-black/30 font-bold">
                      {viewerZoom}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewerZoom((z) => Math.min(130, z + 10))}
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

                <div className="p-4 sm:p-6 overflow-auto max-h-[680px] flex justify-center">
                  <div
                    id="mandalika-print-sheet"
                    style={{
                      transform: `scale(${viewerZoom / 100})`,
                      transformOrigin: 'top center',
                    }}
                    className={`w-full ${
                      orientation === 'Landscape' ? 'max-w-[780px]' : 'max-w-[680px]'
                    } bg-white shadow-xl overflow-hidden transition-transform duration-150`}
                  >
                    <div className={currentViewerPage === 1 ? 'block' : 'screen-only-single-page'}>
                      <ReportHeaderBanner
                        activePeriodText={activePeriodText}
                        todayReadable={todayReadable}
                      />
                      <ReportSummarySection
                        previewData={previewData}
                        previewPayments={previewPayments}
                        includeKpi={includeKpi}
                        includeChart={includeChart}
                        includeCategory={includeCategory}
                      />
                      <ReportFooterBar
                        userName={displayName}
                        paperSize={paperSize}
                        orientation={orientation}
                        pageNumber={1}
                        totalPages={totalViewerPages}
                      />
                    </div>

                    {includeAllNotes && (
                      <div
                        className={
                          currentViewerPage === 2
                            ? 'block print-only-page-2'
                            : 'print-only-page-2'
                        }
                      >
                        <ReportHeaderBanner
                          activePeriodText={activePeriodText}
                          todayReadable={todayReadable}
                        />
                        <ReportTransactionsSection
                          previewData={previewData}
                          activePeriodText={activePeriodText}
                        />
                        <ReportFooterBar
                          userName={displayName}
                          paperSize={paperSize}
                          orientation={orientation}
                          pageNumber={2}
                          totalPages={totalViewerPages}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}