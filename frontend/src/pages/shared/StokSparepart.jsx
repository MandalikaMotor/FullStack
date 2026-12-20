import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  FileText,
  Pencil,
  Trash2,
  X,
  Eye,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Minus,
  ArrowLeft,
} from 'lucide-react';
import {
  getSpareparts,
  addNewSparepart,
  restockSparepart,
  updateSparepart,
  deleteSparepart,
  fetchSparepartsFromApi,
  createSparepartApi,
  updateSparepartApi,
  restockSparepartApi,
  deleteSparepartApi,
  renameSparepartCategoryApi,
} from '../../utils/sparepartStore';
import { getApiErrorMessage, getAuthToken } from '../../services/api';
import { formatRupiah } from '../../utils/formatRupiah';
import ConfirmModal from '../../components/ConfirmModal';
import CustomSelect from '../../components/CustomSelect';

const CATEGORY_STORAGE_KEY = 'mandalika_sparepart_categories_v1';
const DEFAULT_CATEGORIES = ['Mesin', 'Rem', 'Kelistrikan', 'Oli & Cairan', 'Ban & Roda'];
const MODAL_SHADOW_STYLE = { boxShadow: '0 22px 55px rgba(0, 0, 0, 0.55)' };

function loadLogoImage(src = '/logo-mandalika.png') {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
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

function drawRestockCanvasHeader(ctx, width, docNumber, printedDateText, logoImg = null) {
  const headerH = 140;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, headerH);

  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(48, 30, 70, 70, 14);
    ctx.clip();
    const ratio = Math.min(70 / logoImg.width, 70 / logoImg.height);
    const drawW = logoImg.width * ratio;
    const drawH = logoImg.height * ratio;
    const offsetX = 48 + (70 - drawW) / 2;
    const offsetY = 30 + (70 - drawH) / 2;
    ctx.drawImage(logoImg, offsetX, offsetY, drawW, drawH);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 48, 34, 62, 62, 15, '#8C0000');
    ctx.fillStyle = '#FFE100';
    ctx.font = '900 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 79, 66);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8C0000';
  ctx.font = '900 30px sans-serif';
  ctx.fillText('Mandalika Motor', 132, 62);

  ctx.fillStyle = '#260000';
  ctx.font = '700 17px sans-serif';
  ctx.fillText('Daftar Pengadaan & Restok Suku Cadang', 132, 92);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8C0000';
  ctx.font = '800 12px sans-serif';
  ctx.fillText('NO. DOKUMEN', width - 48, 44);

  ctx.fillStyle = '#260000';
  ctx.font = '800 18px sans-serif';
  ctx.fillText(docNumber, width - 48, 70);

  ctx.fillStyle = '#6B7280';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(`Dicetak ${printedDateText}`, width - 48, 94);

  ctx.fillStyle = '#8C0000';
  ctx.fillRect(48, headerH - 4, width - 96, 3.5);

  return headerH + 22;
}

function drawRestockCanvasFooter(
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

function buildRestockCanvases({
  docNumber,
  printedDateText,
  printedBy,
  paperSize,
  orientation,
  restockRows,
  includeKpi,
  includeSafeItems,
  safeItems,
  logoImg,
}) {
  const RENDER_SCALE = 2;
  const isLandscape = orientation === 'Landscape';
  const width = isLandscape ? 1400 : 1000;
  const height = isLandscape ? 1000 : 1414;
  const leftEdge = 48;
  const rightEdge = width - 48;
  const contentWidth = rightEdge - leftEdge;
  const bottomLimit = height - 74;

  const totalItems = restockRows.length;
  const criticalCount = restockRows.filter((r) => r.statusLabel === 'Kritis').length;
  const totalOrderPcs = restockRows.reduce((s, r) => s + r.orderQty, 0);
  const totalEstimatedCost = restockRows.reduce((s, r) => s + r.subtotal, 0);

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
    y = drawRestockCanvasHeader(c2d, width, docNumber, printedDateText, logoImg);
    pages.push(canvas);
    ctx = c2d;
  };

  const ensureSpace = (neededHeight) => {
    if (!ctx || y + neededHeight > bottomLimit) {
      startNewPage();
    }
  };

  startNewPage();

  if (includeKpi) {
    ensureSpace(124);
    const kpis = [
      { label: 'Item Perlu Restok', value: `${totalItems} Item`, accent: true },
      { label: 'Status Kritis', value: `${criticalCount} Item`, accent: false },
      { label: 'Total Kebutuhan', value: `${totalOrderPcs} pcs`, accent: false },
      { label: 'Estimasi Nilai Stok', value: formatRupiah(totalEstimatedCost), accent: true },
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
      ctx.font = idx === 3 ? '900 19px sans-serif' : '900 22px sans-serif';
      ctx.fillText(k.value, x + 16, y + 70, cardW - 32);
    });

    y += cardH + 26;
  }

  const colNoX = leftEdge + 12;
  const colKodeX = leftEdge + 50;
  const colNamaX = leftEdge + 145;
  const colNamaW = isLandscape ? 380 : 230;
  const colKatX = colNamaX + colNamaW + 14;
  const colKatW = isLandscape ? 160 : 115;
  const colSisaRightX = colKatX + colKatW + 90;
  const colOrderRightX = colSisaRightX + 95;
  const colHargaRightX = colOrderRightX + 125;
  const colSubRightX = rightEdge - 12;

  const drawRestockTableHeader = (sectionTitle = null) => {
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
    ctx.fillText('NO', colNoX, y + 22);
    ctx.fillText('KODE', colKodeX, y + 22);
    ctx.fillText('NAMA SUKU CADANG', colNamaX, y + 22);
    ctx.fillText('KATEGORI', colKatX, y + 22);
    ctx.textAlign = 'right';
    ctx.fillText('SISA / MIN', colSisaRightX, y + 22);
    ctx.fillText('ORDER', colOrderRightX, y + 22);
    ctx.fillText('HARGA SATUAN', colHargaRightX, y + 22);
    ctx.fillText('SUBTOTAL', colSubRightX, y + 22);
    y += 44;
  };

  ensureSpace(95);
  drawRestockTableHeader('Daftar Suku Cadang yang Perlu Direstok (Prioritas Kritis & Menipis)');

  if (restockRows.length === 0) {
    drawRoundedRect(ctx, leftEdge, y, contentWidth, 56, 12, '#FBF8F8', '#E5E7EB');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 13px sans-serif';
    ctx.fillText(
      'Semua stok suku cadang berada di atas batas minimum. Tidak ada item yang perlu direstok.',
      leftEdge + contentWidth / 2,
      y + 33
    );
    y += 74;
  } else {
    restockRows.forEach((row, idx) => {
      ctx.font = '700 12px sans-serif';
      const nameLines = wrapCanvasText(ctx, `${row.nama} (${row.statusLabel})`, colNamaW);
      ctx.font = '600 12px sans-serif';
      const katLines = wrapCanvasText(ctx, row.kategori || '-', colKatW);

      const maxLines = Math.max(nameLines.length, katLines.length, 1);
      const lineStep = 17;
      const textBlockH = maxLines * lineStep;
      const totalRowH = textBlockH + 14;

      if (y + totalRowH > bottomLimit) {
        startNewPage();
        drawRestockTableHeader('Daftar Suku Cadang yang Perlu Direstok (Lanjutan)');
      }

      if (row.statusLabel === 'Kritis') {
        drawRoundedRect(ctx, leftEdge - 4, y - 6, contentWidth + 8, textBlockH + 8, 8, '#FEF2F2');
      }

      const baseTextY = y + 12;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(`${idx + 1}`, colNoX, baseTextY);

      ctx.fillStyle = '#8C0000';
      ctx.font = '800 12px sans-serif';
      ctx.fillText(row.kode || '-', colKodeX, baseTextY);

      ctx.fillStyle = '#260000';
      ctx.font = '700 12px sans-serif';
      nameLines.forEach((line, lIdx) => {
        ctx.fillText(line, colNamaX, baseTextY + lIdx * lineStep);
      });

      ctx.fillStyle = '#4B5563';
      ctx.font = '600 12px sans-serif';
      katLines.forEach((line, lIdx) => {
        ctx.fillText(line, colKatX, baseTextY + lIdx * lineStep);
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = row.statusLabel === 'Kritis' ? '#B91C1C' : '#B45309';
      ctx.font = '800 12px sans-serif';
      ctx.fillText(`${row.stok} / ${row.minStok}`, colSisaRightX, baseTextY);

      ctx.fillStyle = '#8C0000';
      ctx.font = '900 12px sans-serif';
      ctx.fillText(`+${row.orderQty} pcs`, colOrderRightX, baseTextY);

      ctx.fillStyle = '#374151';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(formatRupiah(row.harga), colHargaRightX, baseTextY);

      ctx.fillStyle = '#260000';
      ctx.font = '800 13px sans-serif';
      ctx.fillText(formatRupiah(row.subtotal), colSubRightX, baseTextY);

      y += textBlockH + 4;
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftEdge, y);
      ctx.lineTo(rightEdge, y);
      ctx.stroke();
      y += 10;
    });

    ensureSpace(54);
    y += 4;
    drawRoundedRect(ctx, leftEdge, y, contentWidth, 42, 10, '#FAF6F5', '#EFE4E4');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#260000';
    ctx.font = '800 13px sans-serif';
    ctx.fillText(`TOTAL PENGADAAN (${totalItems} ITEM)`, colNoX, y + 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8C0000';
    ctx.font = '900 13px sans-serif';
    ctx.fillText(`+${totalOrderPcs} pcs`, colOrderRightX, y + 26);
    ctx.fillText(formatRupiah(totalEstimatedCost), colSubRightX, y + 26);
    y += 62;
  }

  if (includeSafeItems && safeItems.length > 0) {
    ensureSpace(95);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#260000';
    ctx.font = '800 16px sans-serif';
    ctx.fillText(`Lampiran Stok Gudang Kondisi Aman (${safeItems.length} Item)`, leftEdge, y + 14);
    y += 28;

    drawRoundedRect(ctx, leftEdge, y, contentWidth, 34, 8, '#F9FAFB', '#E5E7EB');
    ctx.fillStyle = '#4B5563';
    ctx.font = '800 11px sans-serif';
    ctx.fillText('KODE', colNoX, y + 21);
    ctx.fillText('NAMA SUKU CADANG', colNamaX, y + 21);
    ctx.fillText('KATEGORI', colKatX, y + 21);
    ctx.textAlign = 'right';
    ctx.fillText('STOK / MIN', colOrderRightX, y + 21);
    ctx.fillText('HARGA SATUAN', colSubRightX, y + 21);
    y += 42;

    safeItems.forEach((item) => {
      if (y + 28 > bottomLimit) {
        startNewPage();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(item.kode || '-', colNoX, y + 12);

      ctx.fillStyle = '#260000';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(item.nama, colNamaX, y + 12, colNamaW);

      ctx.fillStyle = '#6B7280';
      ctx.fillText(item.kategori || '-', colKatX, y + 12, colKatW);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#15803D';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(`${item.stok} / ${item.minStok} pcs`, colOrderRightX, y + 12);

      ctx.fillStyle = '#260000';
      ctx.font = '700 12px sans-serif';
      ctx.fillText(formatRupiah(item.harga), colSubRightX, y + 12);

      y += 22;
      ctx.strokeStyle = '#F3F4F6';
      ctx.beginPath();
      ctx.moveTo(leftEdge, y);
      ctx.lineTo(rightEdge, y);
      ctx.stroke();
      y += 8;
    });

    y += 14;
  }

  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pCtx = canvas.getContext('2d');
    pCtx.save();
    pCtx.scale(RENDER_SCALE, RENDER_SCALE);
    drawRestockCanvasFooter(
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

export default function StokSparepart() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  })();
  const isOwner = user?.role === 'owner';
  const displayName = user?.username || user?.name || 'Pengguna';

  const todayReadable = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const docNumber = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `RST-${y}${m}${d}`;
  }, []);

  const [logoImg, setLogoImg] = useState(null);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(() => {
    const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [showAddForm, setShowAddForm] = useState(false);

  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Mesin');
  const [hargaBeli, setHargaBeli] = useState('');
  const [harga, setHarga] = useState('');
  const [stok, setStok] = useState('');
  const [minStok, setMinStok] = useState('15');
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [isRestockPdfOpen, setIsRestockPdfOpen] = useState(false);
  const [paperSize, setPaperSize] = useState('A4');
  const [orientation, setOrientation] = useState('Portrait');
  const [includeRestockKpi, setIncludeRestockKpi] = useState(true);
  const [includeSafeItems, setIncludeSafeItems] = useState(false);
  const [viewerZoom, setViewerZoom] = useState(100);
  const [viewerPage, setViewerPage] = useState(1);

  const loadData = () => {
    const data = getSpareparts();
    setItems(data);

    const savedCats = (() => {
      try {
        const raw = localStorage.getItem(CATEGORY_STORAGE_KEY);
        return raw ? JSON.parse(raw) : DEFAULT_CATEGORIES;
      } catch {
        return DEFAULT_CATEGORIES;
      }
    })();
    const merged = Array.from(
      new Set([...savedCats, ...data.map((d) => d.kategori).filter(Boolean)])
    );
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(merged));
    setCategories(merged);
  };

  useEffect(() => {
    let active = true;
    loadLogoImage('/logo-mandalika.png').then((img) => {
      if (active) setLogoImg(img);
    });

    const syncFromCache = () => {
      const data = getSpareparts();
      if (!active) return;
      setItems(data);
      const savedCats = (() => {
        try {
          const raw = localStorage.getItem(CATEGORY_STORAGE_KEY);
          return raw ? JSON.parse(raw) : DEFAULT_CATEGORIES;
        } catch {
          return DEFAULT_CATEGORIES;
        }
      })();
      const merged = Array.from(
        new Set([...savedCats, ...data.map((d) => d.kategori).filter(Boolean)])
      );
      localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(merged));
      setCategories(merged);
    };

    syncFromCache();

    if (getAuthToken()) {
      fetchSparepartsFromApi()
        .then(() => {
          if (active) {
            setApiError('');
            syncFromCache();
          }
        })
        .catch((err) => {
          if (active) {
            setApiError(
              getApiErrorMessage(err, 'Gagal memuat data suku cadang dari server.')
            );
          }
        });
    }

    window.addEventListener('spareparts-updated', syncFromCache);
    return () => {
      active = false;
      window.removeEventListener('spareparts-updated', syncFromCache);
    };
  }, []);

  const handleAddCategory = (newCatName) => {
    const formatted = newCatName.trim();
    if (!formatted) return;

    const existing = categories.find(
      (c) => c.toLowerCase() === formatted.toLowerCase()
    );
    if (existing) {
      setKategori(existing);
      return;
    }

    const updated = [...categories, formatted];
    setCategories(updated);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(updated));
  };

  const handleRenameCategory = async (oldCatName, newCatName) => {
    const trimmedOld = (oldCatName || '').trim();
    const formattedNew = (newCatName || '').trim();
    if (!trimmedOld || !formattedNew) return;

    const existing = categories.find(
      (c) => c.toLowerCase() === formattedNew.toLowerCase()
    );
    const targetName = existing || formattedNew;

    const nextCategories = categories
      .map((c) => (c === trimmedOld ? targetName : c))
      .filter((c, idx, arr) => arr.indexOf(c) === idx);

    setCategories(nextCategories);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(nextCategories));
    setApiError('');

    if (getAuthToken()) {
      try {
        await renameSparepartCategoryApi(trimmedOld, targetName);
      } catch (err) {
        setApiError(getApiErrorMessage(err, 'Gagal mengubah nama kategori di server.'));
      }
    } else {
      const latestParts = getSpareparts();
      latestParts.forEach((part) => {
        if (part.kategori === trimmedOld) {
          updateSparepart(part.id, { ...part, kategori: targetName });
        }
      });
      window.dispatchEvent(new Event('spareparts-updated'));
    }

    if (kategori === trimmedOld) {
      setKategori(targetName);
    }
    if (selectedCategory === trimmedOld) {
      setSelectedCategory(targetName);
    }
    setEditingItem((prev) =>
      prev && prev.kategori === trimmedOld ? { ...prev, kategori: targetName } : prev
    );

    loadData();
  };

  const handleDeleteCategory = async (catToDelete) => {
    const trimmedTarget = (catToDelete || '').trim();
    if (!trimmedTarget) return;

    const nextCategories = categories.filter((c) => c !== trimmedTarget);
    const fallbackCategory = nextCategories[0] || '';

    setCategories(nextCategories);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(nextCategories));
    setApiError('');

    const latestParts = getSpareparts();
    const hasPartsInCategory = latestParts.some((part) => part.kategori === trimmedTarget);

    if (getAuthToken() && hasPartsInCategory && fallbackCategory) {
      try {
        await renameSparepartCategoryApi(trimmedTarget, fallbackCategory);
      } catch (err) {
        setApiError(getApiErrorMessage(err, 'Gagal memindahkan kategori suku cadang di server.'));
      }
    } else if (hasPartsInCategory) {
      latestParts.forEach((part) => {
        if (part.kategori === trimmedTarget) {
          updateSparepart(part.id, { ...part, kategori: fallbackCategory });
        }
      });
      window.dispatchEvent(new Event('spareparts-updated'));
    }

    if (kategori === trimmedTarget) {
      setKategori(fallbackCategory);
    }
    if (selectedCategory === trimmedTarget) {
      setSelectedCategory('Semua');
    }
    setEditingItem((prev) =>
      prev && prev.kategori === trimmedTarget ? { ...prev, kategori: fallbackCategory } : prev
    );

    loadData();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!nama || !harga || !stok) return;
    setApiError('');
    setIsSubmitting(true);
    try {
      if (getAuthToken()) {
        await createSparepartApi({
          nama,
          kategori,
          hargaBeli: hargaBeli || 0,
          harga,
          stok,
          minStok,
        });
      } else {
        addNewSparepart({ nama, kategori, hargaBeli: hargaBeli || 0, harga, stok, minStok });
      }
      setNama('');
      setHargaBeli('');
      setHarga('');
      setStok('');
      setShowAddForm(false);
      loadData();
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Gagal menambahkan suku cadang ke server.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem || !editingItem.nama) return;
    setApiError('');
    setIsSubmitting(true);
    try {
      if (getAuthToken()) {
        await updateSparepartApi(editingItem.id, editingItem);
      } else {
        updateSparepart(editingItem.id, editingItem);
      }
      setEditingItem(null);
      loadData();
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Gagal menyimpan perubahan suku cadang.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteSparepart = async () => {
    if (!deleteTarget) return;
    setApiError('');
    setIsSubmitting(true);
    try {
      if (getAuthToken()) {
        await deleteSparepartApi(deleteTarget.id);
      } else {
        deleteSparepart(deleteTarget.id);
      }
      setDeleteTarget(null);
      setEditingItem(null);
      loadData();
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Gagal menghapus suku cadang dari server.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickRestock = async (id, qty) => {
    setApiError('');
    try {
      if (getAuthToken()) {
        await restockSparepartApi(id, qty);
      } else {
        restockSparepart(id, qty);
      }
      loadData();
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Gagal melakukan restok suku cadang.'));
    }
  };

  const getStockStatus = (item) => {
    const currentStock = Number(item.stok) || 0;
    const minStock = Math.max(1, Number(item.minStok) || 1);
    const ratio = currentStock / minStock;

    if (currentStock <= 5 || ratio <= 0.25) {
      return {
        label: 'Kritis',
        badge: 'bg-red-100 text-red-700',
        bar: 'bg-red-600',
        rowBg: 'bg-red-50/40',
        dot: 'bg-red-500',
      };
    }
    if (currentStock <= minStock) {
      return {
        label: 'Menipis',
        badge: 'bg-amber-100 text-amber-800',
        bar: 'bg-amber-500',
        rowBg: '',
        dot: 'bg-[#FFE100]',
      };
    }
    return {
      label: 'Aman',
      badge: 'bg-green-100 text-green-700',
      bar: 'bg-green-500',
      rowBg: '',
      dot: 'bg-green-500',
    };
  };

  const filteredItems = items.filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.kode.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'Semua' || item.kategori === selectedCategory;
    return matchSearch && matchCat;
  });

  const lowStockItems = items.filter(
    (item) => (Number(item.stok) || 0) <= Math.max(1, Number(item.minStok) || 1)
  );

  const safeItems = items.filter(
    (item) => (Number(item.stok) || 0) > Math.max(1, Number(item.minStok) || 1)
  );

  const restockPdfRows = useMemo(() => {
    return lowStockItems
      .map((item) => {
        const st = getStockStatus(item);
        const currentStock = Number(item.stok) || 0;
        const minStock = Math.max(1, Number(item.minStok) || 1);
        const orderQty = Math.max(1, minStock - currentStock);
        const hargaSatuan = Number(item.harga) || 0;
        return {
          ...item,
          stok: currentStock,
          minStok: minStock,
          harga: hargaSatuan,
          orderQty,
          subtotal: orderQty * hargaSatuan,
          statusLabel: st.label,
        };
      })
      .sort((a, b) => {
        if (a.statusLabel !== b.statusLabel) {
          return a.statusLabel === 'Kritis' ? -1 : 1;
        }
        return a.stok - b.stok;
      });
  }, [lowStockItems]);

  const totalRestockNeeded = restockPdfRows.reduce((sum, r) => sum + r.orderQty, 0);
  const totalRestockCost = restockPdfRows.reduce((sum, r) => sum + r.subtotal, 0);
  const criticalRestockCount = restockPdfRows.filter((r) => r.statusLabel === 'Kritis').length;

  const totalViewerPages = includeSafeItems && safeItems.length > 0 ? 2 : 1;
  const currentViewerPage = Math.min(viewerPage, totalViewerPages);

  const estimatedPdfSize = useMemo(() => {
    let kb = 240 + restockPdfRows.length * 12;
    if (includeRestockKpi) kb += 45;
    if (includeSafeItems) kb += 80;
    return `± ${kb} KB`;
  }, [restockPdfRows.length, includeRestockKpi, includeSafeItems]);

  const handleDownloadRestockPdf = async () => {
    const loadedLogo = logoImg || (await loadLogoImage('/logo-mandalika.png'));
    const canvases = buildRestockCanvases({
      docNumber,
      printedDateText: todayReadable,
      printedBy: displayName,
      paperSize,
      orientation,
      restockRows: restockPdfRows,
      includeKpi: includeRestockKpi,
      includeSafeItems,
      safeItems,
      logoImg: loadedLogo,
    });

    const blob = buildStyledPdfBlobFromCanvases(canvases, paperSize, orientation);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daftar-restok-mandalika-motor-${docNumber.toLowerCase()}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  const filterTabs = ['Semua', ...categories];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Suku Cadang</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Kelola stok dan pantau item yang perlu direstok
        </p>
      </div>

      {apiError && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-[#8C0000]">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => setApiError('')}
            className="p-1 rounded-full hover:bg-red-100 cursor-pointer outline-none"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama suku cadang"
              className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm bg-white border border-gray-200 rounded-full focus:border-[#8C0000] outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer outline-none ${
                  selectedCategory === cat
                    ? 'bg-[#260000] text-white'
                    : 'bg-white text-[#260000] border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {isOwner && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer shrink-0 self-start xl:self-auto outline-none"
          >
            <Plus size={17} strokeWidth={2.5} />
            Tambah Suku Cadang
          </button>
        )}
      </div>

      {isOwner && showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-5 rounded-3xl shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#260000] text-sm sm:text-base">
              Tambah Suku Cadang Baru ke Gudang
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 cursor-pointer outline-none"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Nama Suku Cadang *
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Busi Iridium"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
              <CustomSelect
                value={kategori}
                onChange={setKategori}
                options={categories}
                onAddNew={handleAddCategory}
                onRenameOption={handleRenameCategory}
                onDeleteOption={handleDeleteCategory}
                addNewLabel="Tambah Kategori Baru"
                addNewPlaceholder="Contoh: Aksesoris"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Harga Beli (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={hargaBeli}
                onChange={(e) => setHargaBeli(e.target.value)}
                placeholder="20000"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Harga Jual (Rp) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                placeholder="30000"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Stok Awal *</label>
              <input
                type="number"
                required
                min={0}
                value={stok}
                onChange={(e) => setStok(e.target.value)}
                placeholder="10"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-gray-600">Batas Min. Reminder:</label>
              <input
                type="number"
                min={1}
                value={minStok}
                onChange={(e) => setMinStok(e.target.value)}
                className="w-20 px-3 py-1.5 text-xs font-bold bg-[#FBF8F8] rounded-xl text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-full bg-[#8C0000] text-white text-xs font-extrabold hover:bg-[#260000] transition cursor-pointer outline-none disabled:opacity-60"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Barang'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-3xl shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-extrabold text-[#260000]">Daftar Suku Cadang</h3>
            <span className="text-xs font-bold text-[#8C0000] text-right">
              {items.length} item • {lowStockItems.length} perlu restok
            </span>
          </div>

          <div className="md:hidden space-y-3">
            {filteredItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400 font-semibold rounded-2xl bg-[#FBF8F8]">
                Belum ada data suku cadang.
              </div>
            ) : (
              filteredItems.map((item) => {
                const st = getStockStatus(item);
                const pct = Math.min(
                  100,
                  Math.round(
                    ((Number(item.stok) || 0) / Math.max(1, Number(item.minStok) || 1)) * 100
                  )
                );

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border border-gray-100 p-3.5 space-y-2.5 ${st.rowBg}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#260000] leading-snug">
                          {item.nama}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">{item.kategori || '-'}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-sm font-black text-[#260000]">
                        {formatRupiah(item.harga)}
                      </span>

                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden shrink-0">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${st.bar}`}
                          />
                        </div>
                        <span className="text-xs font-bold text-[#260000] whitespace-nowrap">
                          {item.stok} pcs
                        </span>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100/80">
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...item })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white text-xs font-bold transition cursor-pointer outline-none"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickRestock(item.id, 1)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-xs font-extrabold transition cursor-pointer outline-none"
                        >
                          <span>+1 Stok</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                  <th className="py-3 pr-3">Nama</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Harga</th>
                  <th className="py-3 px-3">Stok</th>
                  <th className="py-3 px-3">Status</th>
                  {isOwner && <th className="py-3 pl-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isOwner ? 6 : 5}
                      className="py-10 text-center text-xs text-gray-400 font-semibold"
                    >
                      Belum ada data suku cadang.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const st = getStockStatus(item);
                    const pct = Math.min(
                      100,
                      Math.round(
                        ((Number(item.stok) || 0) / Math.max(1, Number(item.minStok) || 1)) * 100
                      )
                    );

                    return (
                      <tr key={item.id} className={`${st.rowBg} hover:bg-gray-50/80 transition`}>
                        <td className="py-3.5 pr-3 font-bold text-[#260000]">{item.nama}</td>
                        <td className="py-3.5 px-3 text-xs text-gray-500">{item.kategori || '-'}</td>
                        <td className="py-3.5 px-3 font-extrabold text-[#260000]">
                          {formatRupiah(item.harga)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden shrink-0">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full rounded-full ${st.bar}`}
                              />
                            </div>
                            <span className="font-bold text-xs text-[#260000] whitespace-nowrap">
                              {item.stok} pcs
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold ${st.badge}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        {isOwner && (
                          <td className="py-3.5 pl-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingItem({ ...item })}
                                title="Edit detail suku cadang"
                                className="w-7 h-7 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickRestock(item.id, 1)}
                                title="Tambah +1 stok"
                                className="w-7 h-7 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-black inline-flex items-center justify-center transition cursor-pointer outline-none"
                              >
                                +
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#8C0000] text-white rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
              <AlertTriangle size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#FFE100]">Reminder Restok</h3>
              <p className="text-xs text-gray-200">{lowStockItems.length} item stok menipis</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {lowStockItems.length === 0 ? (
              <div className="bg-[#260000]/40 rounded-2xl p-4 text-xs text-center text-gray-200">
                Semua stok suku cadang dalam kondisi aman.
              </div>
            ) : (
              lowStockItems.map((item) => {
                const st = getStockStatus(item);
                const needed = Math.max(
                  1,
                  (Number(item.minStok) || 0) - (Number(item.stok) || 0)
                );

                return (
                  <div
                    key={item.id}
                    className="bg-[#260000]/45 rounded-2xl px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.nama}
                        </p>
                        <p className="text-[11px] text-gray-300">
                          Sisa {item.stok} • min {item.minStok}
                        </p>
                      </div>
                    </div>

                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => handleQuickRestock(item.id, needed)}
                        title="Klik untuk langsung restock"
                        className="px-3 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs shrink-0 transition cursor-pointer outline-none"
                      >
                        +{needed} pcs
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-white/15 text-[#FFE100] font-bold text-[11px] shrink-0">
                        +{needed} pcs
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-2 border-t border-white/15 space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-gray-200">Total kebutuhan restok</span>
              <span className="font-extrabold text-[#FFE100]">{totalRestockNeeded} pcs</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setViewerPage(1);
                setViewerZoom(100);
                setIsRestockPdfOpen(true);
              }}
              className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer outline-none"
            >
              <FileText size={16} />
              <span>Buat Daftar Restok</span>
            </button>
          </div>
        </div>
      </div>

      {isRestockPdfOpen && (
        <div className="print-reset-wrapper fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#FAF6F5] w-full max-w-6xl rounded-3xl shadow-2xl overflow-hidden my-auto">
            <div className="bg-white px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-[#8C0000] flex items-center justify-center shrink-0">
                  <Eye size={20} strokeWidth={2.3} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#260000] leading-tight">
                    Preview Daftar Restok Suku Cadang
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Tinjau dokumen pengadaan stok sebelum diunduh atau dicetak
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRestockPdfOpen(false)}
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
                    <FileText size={15} className="text-[#8C0000]" />
                    <h4 className="font-extrabold text-[#260000] text-sm">Informasi Dokumen</h4>
                  </div>

                  <div className="flex items-center justify-between py-1 border-b border-gray-50">
                    <span className="text-gray-400">No. Dokumen</span>
                    <span className="font-bold text-[#260000]">: {docNumber}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-gray-50">
                    <span className="text-gray-400">Tanggal Cetak</span>
                    <span className="font-bold text-[#260000]">: {todayReadable}</span>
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
                  <h4 className="font-extrabold text-[#260000] text-sm">Ukuran &amp; Orientasi</h4>
                  <div className="grid grid-cols-2 gap-2">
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
                      label: 'Ringkasan & Estimasi Biaya',
                      state: includeRestockKpi,
                      setter: setIncludeRestockKpi,
                    },
                    {
                      label: 'Lampiran stok gudang aman',
                      state: includeSafeItems,
                      setter: (nextVal) => {
                        setIncludeSafeItems(nextVal);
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
                    onClick={() => window.print()}
                    className="w-full py-3 rounded-xl bg-[#8C0000] hover:bg-[#6f0000] text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer outline-none"
                  >
                    <Printer size={16} />
                    <span>Cetak</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadRestockPdf}
                    className="w-full py-3 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer outline-none"
                  >
                    <Download size={16} />
                    <span>Unduh PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsRestockPdfOpen(false)}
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
                      onClick={handleDownloadRestockPdf}
                      title="Unduh PDF"
                      className="p-1.5 rounded hover:bg-white/15 cursor-pointer outline-none"
                    >
                      <Download size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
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
                      <div className="bg-white px-6 pt-5 pb-4 border-b-[3px] border-[#8C0000]">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <img
                              src="/logo-mandalika.png"
                              alt="Logo Mandalika Motor"
                              className="w-12 h-12 rounded-xl object-contain shrink-0"
                            />
                            <div>
                              <h4 className="text-lg font-black text-[#8C0000] leading-tight">
                                Mandalika Motor
                              </h4>
                              <p className="text-xs font-bold text-[#260000] mt-0.5">
                                Daftar Pengadaan &amp; Restok Suku Cadang
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#8C0000] block">
                              NO. DOKUMEN
                            </span>
                            <p className="text-xs font-extrabold text-[#260000] mt-0.5">
                              {docNumber}
                            </p>
                            <p className="text-[10px] text-gray-500 mt-0.5">
                              Dicetak {todayReadable}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 space-y-4 text-xs">
                        {includeRestockKpi && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
                              <p className="text-[10px] text-gray-500 font-semibold">
                                Item Perlu Restok
                              </p>
                              <p className="text-sm font-black text-[#8C0000] mt-1">
                                {restockPdfRows.length} Item
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
                              <p className="text-[10px] text-gray-500 font-semibold">
                                Status Kritis
                              </p>
                              <p className="text-sm font-black text-[#260000] mt-1">
                                {criticalRestockCount} Item
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
                              <p className="text-[10px] text-gray-500 font-semibold">
                                Total Kebutuhan
                              </p>
                              <p className="text-sm font-black text-[#260000] mt-1">
                                {totalRestockNeeded} pcs
                              </p>
                            </div>
                            <div className="p-3 rounded-xl bg-[#FAF6F5] border border-red-100/60">
                              <p className="text-[10px] text-gray-500 font-semibold">
                                Estimasi Nilai Stok
                              </p>
                              <p className="text-sm font-black text-[#8C0000] mt-1">
                                {formatRupiah(totalRestockCost)}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <h5 className="text-xs font-extrabold text-[#260000]">
                            Daftar Suku Cadang yang Perlu Direstok
                          </h5>

                          {restockPdfRows.length === 0 ? (
                            <div className="p-6 rounded-xl bg-[#FBF8F8] border border-gray-100 text-center text-[11px] text-gray-500 font-semibold">
                              Semua stok suku cadang dalam kondisi aman. Tidak ada item yang perlu direstok.
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-[11px]">
                                <thead>
                                  <tr className="border-b border-gray-200 text-[#8C0000] font-extrabold">
                                    <th className="py-2 pr-2">Kode</th>
                                    <th className="py-2 px-2">Suku Cadang</th>
                                    <th className="py-2 px-2">Kategori</th>
                                    <th className="py-2 px-2 text-right">Sisa / Min</th>
                                    <th className="py-2 px-2 text-right">Order</th>
                                    <th className="py-2 pl-2 text-right">Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                  {restockPdfRows.map((row) => (
                                    <tr
                                      key={row.id}
                                      className={row.statusLabel === 'Kritis' ? 'bg-red-50/50' : ''}
                                    >
                                      <td className="py-2 pr-2 font-bold text-[#8C0000] whitespace-nowrap">
                                        {row.kode}
                                      </td>
                                      <td className="py-2 px-2 font-bold text-[#260000]">
                                        {row.nama}{' '}
                                        <span
                                          className={`ml-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                            row.statusLabel === 'Kritis'
                                              ? 'bg-red-100 text-red-700'
                                              : 'bg-amber-100 text-amber-800'
                                          }`}
                                        >
                                          {row.statusLabel}
                                        </span>
                                      </td>
                                      <td className="py-2 px-2 text-gray-500">{row.kategori}</td>
                                      <td className="py-2 px-2 text-right font-bold text-gray-700 whitespace-nowrap">
                                        {row.stok} / {row.minStok}
                                      </td>
                                      <td className="py-2 px-2 text-right font-extrabold text-[#8C0000] whitespace-nowrap">
                                        +{row.orderQty} pcs
                                      </td>
                                      <td className="py-2 pl-2 text-right font-extrabold text-[#260000] whitespace-nowrap">
                                        {formatRupiah(row.subtotal)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr className="border-t-2 border-gray-200 bg-[#FAF6F5] font-extrabold text-[#260000]">
                                    <td colSpan={4} className="py-2.5 px-2">
                                      TOTAL PENGADAAN ({restockPdfRows.length} ITEM)
                                    </td>
                                    <td className="py-2.5 px-2 text-right text-[#8C0000] whitespace-nowrap">
                                      +{totalRestockNeeded} pcs
                                    </td>
                                    <td className="py-2.5 pl-2 text-right text-[#8C0000] whitespace-nowrap">
                                      {formatRupiah(totalRestockCost)}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                        <span>
                          Dicetak oleh {displayName} · Mandalika Motor ({paperSize} - {orientation})
                        </span>
                        <span>
                          Halaman 1 / {totalViewerPages}
                        </span>
                      </div>
                    </div>

                    {includeSafeItems && safeItems.length > 0 && (
                      <div
                        className={
                          currentViewerPage === 2
                            ? 'block print-only-page-2'
                            : 'print-only-page-2'
                        }
                      >
                        <div className="bg-white px-6 pt-5 pb-4 border-b-[3px] border-[#8C0000]">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3.5">
                              <img
                                src="/logo-mandalika.png"
                                alt="Logo Mandalika Motor"
                                className="w-12 h-12 rounded-xl object-contain shrink-0"
                              />
                              <div>
                                <h4 className="text-lg font-black text-[#8C0000] leading-tight">
                                  Mandalika Motor
                                </h4>
                                <p className="text-xs font-bold text-[#260000] mt-0.5">
                                  Lampiran Stok Gudang Kondisi Aman
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#8C0000] block">
                                NO. DOKUMEN
                              </span>
                              <p className="text-xs font-extrabold text-[#260000] mt-0.5">
                                {docNumber}
                              </p>
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                Dicetak {todayReadable}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="p-5 space-y-3 text-xs">
                          <h5 className="text-xs font-extrabold text-[#260000]">
                            Daftar Suku Cadang dengan Stok Aman ({safeItems.length} Item)
                          </h5>
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-gray-200 text-gray-500 font-bold">
                                <th className="py-2 pr-2">Kode</th>
                                <th className="py-2 px-2">Suku Cadang</th>
                                <th className="py-2 px-2">Kategori</th>
                                <th className="py-2 px-2 text-right">Stok / Min</th>
                                <th className="py-2 pl-2 text-right">Harga Satuan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {safeItems.map((item) => (
                                <tr key={item.id}>
                                  <td className="py-2 pr-2 font-bold text-gray-600">
                                    {item.kode}
                                  </td>
                                  <td className="py-2 px-2 font-bold text-[#260000]">
                                    {item.nama}
                                  </td>
                                  <td className="py-2 px-2 text-gray-500">{item.kategori}</td>
                                  <td className="py-2 px-2 text-right font-bold text-green-700">
                                    {item.stok} / {item.minStok} pcs
                                  </td>
                                  <td className="py-2 pl-2 text-right font-bold text-[#260000]">
                                    {formatRupiah(item.harga)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                          <span>
                            Dicetak oleh {displayName} · Mandalika Motor ({paperSize} - {orientation})
                          </span>
                          <span>
                            Halaman 2 / {totalViewerPages}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isOwner && editingItem && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            style={MODAL_SHADOW_STYLE}
            className="w-full max-w-md rounded-3xl bg-[#8C0000] overflow-hidden outline-none"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Edit Suku Cadang</h3>
                <p className="text-[11px] text-[#FFE100] font-semibold">{editingItem.kode}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer outline-none"
              >
                <X size={16} />
              </button>
            </div>

            <div className="bg-white p-5 space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Suku Cadang
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.nama}
                  onChange={(e) => setEditingItem({ ...editingItem, nama: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
                  <CustomSelect
                    value={editingItem.kategori}
                    onChange={(val) => setEditingItem({ ...editingItem, kategori: val })}
                    options={categories}
                    onAddNew={handleAddCategory}
                    onRenameOption={handleRenameCategory}
                    onDeleteOption={handleDeleteCategory}
                    addNewLabel="Tambah Kategori Baru"
                    addNewPlaceholder="Contoh: Aksesoris"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Harga Beli (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingItem.hargaBeli ?? 0}
                    onChange={(e) => setEditingItem({ ...editingItem, hargaBeli: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Harga Jual (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editingItem.harga}
                  onChange={(e) => setEditingItem({ ...editingItem, harga: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Jumlah Stok Saat Ini
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingItem.stok}
                    onChange={(e) => setEditingItem({ ...editingItem, stok: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Batas Min. Reminder
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editingItem.minStok}
                    onChange={(e) => setEditingItem({ ...editingItem, minStok: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editingItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition cursor-pointer outline-none"
                >
                  <Trash2 size={15} />
                  <span>Hapus</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2.5 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs shadow-xs transition cursor-pointer outline-none disabled:opacity-60"
                  >
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Suku Cadang"
        subtitle={deleteTarget ? `${deleteTarget.kode} · ${deleteTarget.kategori}` : ''}
        message="Apakah Anda yakin ingin menghapus suku cadang berikut dari daftar gudang?"
        itemName={deleteTarget?.nama}
        confirmLabel="Ya, Hapus Barang"
        onConfirm={confirmDeleteSparepart}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}