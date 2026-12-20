import { useState, useRef } from 'react';
import {
  ScanText,
  Upload,
  Image as ImageIcon,
  Sparkles,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  FileText,
  Save,
  Eye,
} from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import api, { getApiErrorMessage, getAuthToken } from '../../services/api';
import CustomSelect from '../../components/CustomSelect';
import FailureBanner from '../../components/FailureBanner';

const OCR_HISTORY_STORAGE_KEY = 'mandalika_ocr_transactions_v1';
const TRANSACTIONS_STORAGE_KEY = 'mandalika_transactions_v1';
const PAYMENT_OPTIONS = ['Tunai', 'QRIS', 'VA BCA', 'VA Mandiri'];

function generateFallbackOcrNotaCode() {
  return `MM-OCR-${Math.floor(100 + Math.random() * 900)}`;
}

function generateOcrRecordId() {
  return `TRX-OCR-${Date.now()}`;
}

function parsePriceValue(raw) {
  const str = String(raw || '').trim();
  if (!str) return 0;

  const hasRp = /\brp\b/i.test(str);
  const cleaned = str.replace(/rp\.?/gi, '').replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;

  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/[.,]/g, '')) || 0;
  }

  if (hasRp && /^\d{3,8}$/.test(cleaned)) {
    return Number(cleaned) || 0;
  }

  return 0;
}

function normalizeOcrDateInput(rawDate) {
  const str = String(rawDate || '').trim();
  if (!str) return new Date().toISOString().split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${month}-${day}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
}

function isMetaOrHeaderLine(line) {
  return /^(nota|no\.?|inv|invoice|tanggal|tgl|jam|kasir|mekanik|pelanggan|nama|alamat|telp|hp|wa|plat|nopol|motor|kendaraan|metode|status|lunas|bengkel|mandalika)\b/i.test(
    line
  );
}

function parseRawOcrText(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const notaMatch = text.match(/\b(MM[-‐‑–—]?\d{3,6}[-‐‑–—]?\d{2,5})\b/i);
  const platMatch = text.match(/\b([A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3})\b/);
  const pelangganLine = lines.find((l) => /^(pelanggan|nama|cust|pembeli)\b/i.test(l));
  const pelanggan = pelangganLine
    ? pelangganLine.replace(/^(pelanggan|nama|cust|pembeli)\s*[:=-]?\s*/i, '').trim()
    : '';

  const extractedItems = [];
  let fallbackTotal = 0;

  lines.forEach((line, idx) => {
    const isTotalLine =
      /^(total|subtotal|grand\s*total|bayar|tunai|kembalian|kembali|tagihan)\b/i.test(line);

    const matches = [
      ...line.matchAll(/(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+(?!\d)|(?:rp\.?\s*)\d{3,8}\b/gi),
    ];

    if (matches.length === 0) return;

    const lastMatch = matches[matches.length - 1];
    const price = parsePriceValue(lastMatch[0]);
    if (price < 1000) return;

    if (isTotalLine) {
      if (/^(total|subtotal|grand\s*total|tagihan)\b/i.test(line) && price > fallbackTotal) {
        fallbackTotal = price;
      }
      return;
    }

    if (isMetaOrHeaderLine(line)) return;

    const beforePrice = line.slice(0, lastMatch.index).trim();
    const qtyMatch = beforePrice.match(/\b(\d{1,2})\s*[x*]\s*$/i);
    const qty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1;

    const cleanName = beforePrice
      .replace(/\b(\d{1,2})\s*[x*]\s*$/i, '')
      .replace(/^[-•*·|]+\s*/, '')
      .replace(/^\d{1,2}[.)]\s+/, '')
      .replace(/[:=-]+$/, '')
      .trim();

    if (!cleanName || cleanName.length < 2) return;

    extractedItems.push({
      id: `OCR-ITEM-${Date.now()}-${idx}`,
      type: /servis|jasa|setel|tune|ganti oli|cvt|bongkar|kuras/i.test(cleanName)
        ? 'servis'
        : 'part',
      nama: cleanName,
      qty,
      harga: price,
    });
  });

  if (extractedItems.length === 0 && fallbackTotal > 0) {
    extractedItems.push({
      id: `OCR-ITEM-${Date.now()}-total`,
      type: 'servis',
      nama: 'Total Nota Terbaca OCR',
      qty: 1,
      harga: fallbackTotal,
    });
  }

  return {
    notaAsli: notaMatch ? notaMatch[1].toUpperCase() : '',
    tanggalNota: new Date().toISOString().split('T')[0],
    pelanggan,
    motor: '',
    platNomor: platMatch ? platMatch[1].replace(/\s+/g, ' ').toUpperCase() : '',
    mekanik: '',
    metode: /qris/i.test(text)
      ? 'QRIS'
      : /va|transfer|bca|mandiri/i.test(text)
      ? 'VA BCA'
      : 'Tunai',
    items: extractedItems,
  };
}

function normalizeBackendOcrPayload(payload, fallbackRawText = '') {
  if (!payload) return parseRawOcrText(fallbackRawText);

  if (typeof payload === 'string') {
    return parseRawOcrText(payload);
  }

  const data = payload.data || payload;
  const rawText =
    data.rawText || data.raw_text || data.text || data.ocrText || fallbackRawText || '';
  const parsedFromText = parseRawOcrText(rawText);

  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.lines)
    ? data.lines
    : [];

  const normalizedItems = rawItems
    .map((it, idx) => {
      const nama = it?.nama || it?.name || it?.deskripsi || it?.item || '';
      const qty = Math.max(1, Number(it?.qty ?? it?.quantity ?? 1) || 1);
      const rawHarga = it?.harga ?? it?.price ?? it?.total ?? it?.amount ?? 0;
      const parsedHarga = parsePriceValue(rawHarga);
      const harga = parsedHarga > 0 ? parsedHarga : Math.max(0, Number(rawHarga) || 0);
      if (!nama && harga <= 0) return null;
      return {
        id: it?.id || `OCR-API-${Date.now()}-${idx}`,
        type: it?.type === 'part' || it?.type === 'servis' ? it.type : 'servis',
        nama: nama || `Item #${idx + 1}`,
        qty,
        harga,
      };
    })
    .filter(Boolean);

  const items = normalizedItems.length > 0 ? normalizedItems : parsedFromText.items;
  const rawTotal = data.total ?? data.totalAmount ?? 0;
  const fallbackTotal = parsePriceValue(rawTotal) || Math.max(0, Number(rawTotal) || 0);

  if (items.length === 0 && fallbackTotal > 0) {
    items.push({
      id: `OCR-TOTAL-${Date.now()}`,
      type: 'servis',
      nama: 'Total Nota Hasil OCR',
      qty: 1,
      harga: fallbackTotal,
    });
  }

  return {
    notaAsli: data.notaAsli || data.nota || data.invoice || parsedFromText.notaAsli || '',
    tanggalNota: normalizeOcrDateInput(
      data.tanggalNota || data.tanggal || parsedFromText.tanggalNota
    ),
    pelanggan: data.pelanggan || data.customer || parsedFromText.pelanggan || '',
    motor: data.motor || data.kendaraan || parsedFromText.motor || '',
    platNomor: data.platNomor || data.plat || parsedFromText.platNomor || '',
    mekanik: data.mekanik || parsedFromText.mekanik || '',
    metode: data.metode || data.paymentMethod || parsedFromText.metode || 'Tunai',
    items,
    rawText,
  };
}

async function preprocessImageForOcr(imageUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = img.width < 1200 ? 1200 / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(imageUrl);

      ctx.filter = 'grayscale(100%) contrast(165%) brightness(108%)';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}

export default function OcrNotaKasir() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { name: 'Kasir', role: 'kasir' };
    } catch {
      return { name: 'Kasir', role: 'kasir' };
    }
  })();

  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanDone, setScanDone] = useState(false);
  const [ocrFailed, setOcrFailed] = useState(false);
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const [notaAsli, setNotaAsli] = useState('');
  const [tanggalNota, setTanggalNota] = useState(new Date().toISOString().split('T')[0]);
  const [pelanggan, setPelanggan] = useState('');
  const [motor, setMotor] = useState('');
  const [platNomor, setPlatNomor] = useState('');
  const [mekanik, setMekanik] = useState('');
  const [metode, setMetode] = useState('Tunai');
  const [items, setItems] = useState([]);

  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState('servis');
  const [newItemPrice, setNewItemPrice] = useState('');

  const [savedOcrRecords, setSavedOcrRecords] = useState(() => {
    try {
      const saved = localStorage.getItem(OCR_HISTORY_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [saveBanner, setSaveBanner] = useState(null);
  const [saveWarning, setSaveWarning] = useState('');

  const triggerOcrFailure = (customMessage, customCode = 'ERR_OCR_UNREADABLE') => {
    setScanProgress(0);
    setOcrFailed(true);
    console.warn('[OCR FAILED]', customCode, customMessage);
  };

  const applyParsedResult = (parsed) => {
    setRawOcrText(parsed.rawText || '');
    setNotaAsli(parsed.notaAsli || '');
    setTanggalNota(parsed.tanggalNota || new Date().toISOString().split('T')[0]);
    setPelanggan(parsed.pelanggan || '');
    setMotor(parsed.motor || '');
    setPlatNomor(parsed.platNomor || '');
    setMekanik(parsed.mekanik || '');
    setMetode(parsed.metode || 'Tunai');
    setItems(Array.isArray(parsed.items) ? parsed.items : []);
    setScanDone(true);
  };

  const handleFileChange = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setScanDone(false);
    setOcrFailed(false);
    setSaveBanner(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileChange(file);
  };

  const runOcrExtraction = async () => {
    if (!previewUrl) return;
    setIsScanning(true);
    setScanProgress(15);
    setOcrFailed(false);
    setSaveBanner(null);

    const progressTimer = setInterval(() => {
      setScanProgress((prev) => (prev < 88 ? prev + 12 : prev));
    }, 220);

    try {
      if (selectedFile && getAuthToken()) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        const res = await api.post('/ocr/nota', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const payload = res.data;
        if (payload && payload.success !== false) {
          clearInterval(progressTimer);
          setScanProgress(100);
          const parsed = normalizeBackendOcrPayload(payload);
          applyParsedResult({
            ...parsed,
            rawText: parsed.rawText || JSON.stringify(payload, null, 2),
          });
          return;
        }
      }

      const processedSrc = await preprocessImageForOcr(previewUrl);
      const tesseractModule = await import(/* @vite-ignore */ 'tesseract.js');
      const worker = await tesseractModule.createWorker('ind+eng');
      const result = await worker.recognize(processedSrc);
      const detectedText = (result?.data?.text || '').trim();
      await worker.terminate();

      clearInterval(progressTimer);
      setScanProgress(100);

      if (!detectedText) {
        throw new Error('EMPTY_OCR_TEXT');
      }

      const parsed = parseRawOcrText(detectedText);
      applyParsedResult({ ...parsed, rawText: detectedText });
    } catch (err) {
      clearInterval(progressTimer);
      triggerOcrFailure(err?.message || 'Gagal membaca teks nota');
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpdateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              [field]:
                field === 'qty' || field === 'harga' ? Math.max(0, Number(value) || 0) : value,
            }
          : it
      )
    );
  };

  const handleRemoveItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleAddMissingItem = () => {
    const cleanName = newItemName.trim();
    const numericPrice = Number(newItemPrice);
    if (!cleanName || numericPrice <= 0) return;

    setItems((prev) => [
      ...prev,
      {
        id: `OCR-MANUAL-${Date.now()}`,
        type: newItemType,
        nama: cleanName,
        qty: 1,
        harga: numericPrice,
      },
    ]);
    setNewItemName('');
    setNewItemPrice('');
  };

  const totalNominal = items.reduce((sum, item) => sum + item.harga * item.qty, 0);

  const handleSaveToTransactions = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSaveWarning('');
    const notaCode = notaAsli.trim() || generateFallbackOcrNotaCode();
    const kendaraanLabel = `${motor.trim() || 'Motor'}${
      platNomor.trim() ? ` · ${platNomor.trim().toUpperCase()}` : ''
    }`;
    const timeLabel = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (getAuthToken() && metode === 'Tunai') {
      try {
        const normalizedApiItems = items.map((it) => {
          const numericId = Number(it.id);
          const isValidPartId =
            it.type === 'part' && Number.isInteger(numericId) && numericId > 0;
          return {
            id: isValidPartId ? numericId : it.id,
            type: isValidPartId ? 'part' : 'servis',
            nama: it.nama,
            qty: Number(it.qty) || 1,
            harga: Number(it.harga) || 0,
          };
        });
        await api.post('/transactions', {
          nota: notaCode,
          pelanggan: pelanggan.trim() || 'Pelanggan Umum',
          noHp: '-',
          motor: motor.trim() || 'Motor',
          platNomor: platNomor.trim().toUpperCase(),
          items: normalizedApiItems,
          metode: 'Tunai',
          tunai: totalNominal,
        });
      } catch (err) {
        setSaveWarning(
          getApiErrorMessage(
            err,
            'Data disimpan di arsip lokal OCR, namun gagal disinkronkan ke server.'
          )
        );
      }
    }

    const newRecord = {
      id: generateOcrRecordId(),
      nota: notaCode,
      tanggal: tanggalNota,
      pelanggan: pelanggan.trim() || 'Pelanggan Umum',
      kendaraan: kendaraanLabel,
      mekanik,
      metode,
      items,
      total: totalNominal,
      sumber: 'OCR Foto Nota',
      diinputOleh: user.name || 'Kasir',
      createdAt: timeLabel,
    };

    const updated = [newRecord, ...savedOcrRecords];
    setSavedOcrRecords(updated);
    localStorage.setItem(OCR_HISTORY_STORAGE_KEY, JSON.stringify(updated));

    try {
      const existingTrx = JSON.parse(localStorage.getItem(TRANSACTIONS_STORAGE_KEY) || '[]');
      const list = Array.isArray(existingTrx) ? existingTrx : [];
      const trxEntry = {
        id: notaCode,
        fullId: notaCode,
        isoDate: tanggalNota,
        tanggal: tanggalNota === new Date().toISOString().split('T')[0] ? 'Hari Ini' : tanggalNota,
        waktu: timeLabel,
        kasir: user.name || 'Kasir',
        pelanggan: newRecord.pelanggan,
        kendaraan: kendaraanLabel,
        metode,
        items: items.map((it) => ({
          ...it,
          deskripsi: it.nama,
        })),
        total: totalNominal,
        status: 'Lunas',
      };
      localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify([trxEntry, ...list]));
    } catch (storageErr) {
      console.error('Gagal menyimpan cache transaksi OCR:', storageErr);
    }

    window.dispatchEvent(new Event('transactions-updated'));
    setSaveBanner(newRecord);
  };

  const handleResetAll = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setScanDone(false);
    setOcrFailed(false);
    setSaveWarning('');
    setScanProgress(0);
    setRawOcrText('');
    setItems([]);
    setNotaAsli('');
    setPelanggan('');
    setMotor('');
    setPlatNomor('');
    setSaveBanner(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-extrabold text-[#260000]">Scan OCR Nota Lama</h2>
            <span className="px-3 py-0.5 rounded-full bg-[#FFE100] text-[#260000] text-[11px] font-extrabold">
              Khusus Kasir
            </span>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Unggah foto nota pembayaran fisik sebelumnya untuk dimasukkan otomatis ke sistem kasir
          </p>
        </div>

        {previewUrl && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-[#260000] font-bold text-xs cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw size={14} />
            <span>Scan Nota Lain</span>
          </button>
        )}
      </div>

      <FailureBanner
        visible={ocrFailed}
        badge="OCR GAGAL"
        code="ERR_OCR_UNREADABLE"
        title="Teks pada Foto Nota Tidak Berhasil Dibaca"
        message="Gambar nota terlalu buram, terpotong, atau tidak mengandung teks yang jelas. Silakan scan ulang atau isi data nota secara manual."
        retryLabel="Scan Ulang"
        onRetry={() => {
          setOcrFailed(false);
          if (previewUrl) runOcrExtraction();
        }}
        secondaryLabel="Input Manual"
        onSecondary={() => {
          setOcrFailed(false);
          setScanDone(true);
        }}
        onDismiss={() => setOcrFailed(false)}
      />

      {saveWarning && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{saveWarning}</span>
          <button
            type="button"
            onClick={() => setSaveWarning('')}
            className="underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {saveBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-extrabold text-emerald-900">
                Transaksi dari Foto Nota Berhasil Ditambahkan!
              </p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Nota <span className="font-bold">{saveBanner.nota}</span> · {saveBanner.pelanggan} (
                {saveBanner.kendaraan}) · Total{' '}
                <span className="font-extrabold">{formatRupiah(saveBanner.total)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSaveBanner(null)}
            className="px-3.5 py-1.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer self-end sm:self-auto"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                <ScanText size={18} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">Foto Nota Pembayaran</h3>
                <p className="text-[11px] text-gray-400">Format JPG, PNG, atau WEBP</p>
              </div>
            </div>

            {selectedFile && (
              <span className="text-[11px] font-bold text-gray-500 truncate max-w-[130px]">
                {selectedFile.name}
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
            className="hidden"
          />

          {!previewUrl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#8C0000]/30 hover:border-[#8C0000] bg-[#FBF8F8] hover:bg-[#FFFDF2] rounded-2xl p-8 text-center cursor-pointer transition-all space-y-3"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#8C0000] text-[#FFE100] mx-auto flex items-center justify-center">
                <Upload size={22} />
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#260000]">
                  Klik atau seret foto nota ke sini
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Pastikan tulisan nomor nota, rincian servis/barang, dan harga terlihat jelas
                </p>
              </div>
              <span className="inline-block px-4 py-2 rounded-full bg-[#FFE100] text-[#260000] font-extrabold text-xs">
                Pilih Foto dari Perangkat
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden bg-[#260000] border border-gray-200 flex items-center justify-center max-h-96">
                <img
                  src={previewUrl}
                  alt="Preview foto nota"
                  className="w-full max-h-96 object-contain"
                />

                {isScanning && (
                  <div className="absolute inset-0 bg-[#260000]/75 flex flex-col items-center justify-center text-white p-4">
                    <Sparkles size={28} className="text-[#FFE100] animate-bounce mb-2" />
                    <p className="text-sm font-extrabold">Membaca Teks Nota (OCR)...</p>
                    <div className="w-48 h-2 bg-white/20 rounded-full overflow-hidden mt-3">
                      <div
                        style={{ width: `${scanProgress}%` }}
                        className="h-full bg-[#FFE100] transition-all duration-200"
                      />
                    </div>
                    <p className="text-[11px] text-[#FFE100] font-bold mt-1.5">{scanProgress}%</p>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 px-3 rounded-full bg-[#FBF8F8] hover:bg-gray-100 text-[#260000] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon size={14} />
                  <span>Ganti Foto</span>
                </button>

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={runOcrExtraction}
                  className="flex-2 py-2.5 px-4 rounded-full bg-[#8C0000] hover:bg-[#6E0000] disabled:opacity-50 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <ScanText size={15} className="text-[#FFE100]" />
                  <span>{scanDone ? 'Scan Ulang Foto' : 'Mulai Ekstrak OCR'}</span>
                </button>
              </div>

              {rawOcrText && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowRawText((prev) => !prev)}
                    className="text-xs font-bold text-[#8C0000] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye size={13} />
                    <span>{showRawText ? 'Sembunyikan Teks Mentah OCR' : 'Lihat Teks Mentah OCR'}</span>
                  </button>
                  {showRawText && (
                    <pre className="mt-2 p-3 rounded-xl bg-[#FBF8F8] text-[11px] text-gray-700 font-mono whitespace-pre-wrap border border-gray-200/70 max-h-40 overflow-y-auto">
                      {rawOcrText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveToTransactions}
          className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">
                Hasil Pembacaan &amp; Koreksi Data Nota
              </h3>
              <p className="text-xs text-gray-400">
                Periksa kembali data hasil scan sebelum ditambahkan ke riwayat transaksi
              </p>
            </div>
            {scanDone && (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                Terbaca Otomatis
              </span>
            )}
          </div>

          {!scanDone && items.length === 0 ? (
            <div className="py-20 px-6 rounded-2xl bg-[#FBF8F8] text-center space-y-2">
              <FileText size={28} className="text-gray-300 mx-auto" />
              <p className="text-xs sm:text-sm font-bold text-gray-500">
                Belum ada data nota yang dipindai
              </p>
              <p className="text-xs text-gray-400 max-w-md mx-auto">
                Unggah foto nota pembayaran di panel kiri lalu klik{' '}
                <span className="font-extrabold text-[#260000]">Mulai Ekstrak OCR</span> untuk
                mengisi form ini secara otomatis.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nomor Nota Asli
                  </label>
                  <input
                    type="text"
                    value={notaAsli}
                    onChange={(e) => setNotaAsli(e.target.value)}
                    placeholder="MM-1109-123"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-extrabold text-[#8C0000] uppercase outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Tanggal Transaksi di Nota
                  </label>
                  <input
                    type="date"
                    value={tanggalNota}
                    onChange={(e) => setTanggalNota(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nama Pelanggan
                  </label>
                  <input
                    type="text"
                    value={pelanggan}
                    onChange={(e) => setPelanggan(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Tipe Motor</label>
                  <input
                    type="text"
                    value={motor}
                    onChange={(e) => setMotor(e.target.value)}
                    placeholder="Honda Vario 125"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nomor Polisi (Plat)
                  </label>
                  <input
                    type="text"
                    value={platNomor}
                    onChange={(e) => setPlatNomor(e.target.value)}
                    placeholder="DR 1234 AB"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] uppercase outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Metode Pembayaran
                  </label>
                  <CustomSelect value={metode} onChange={setMetode} options={PAYMENT_OPTIONS} />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Mekanik yang Menangani
                  </label>
                  <input
                    type="text"
                    value={mekanik}
                    onChange={(e) => setMekanik(e.target.value)}
                    placeholder="Nama mekanik (opsional)"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-[#260000]">
                    Rincian Item Jasa &amp; Suku Cadang ({items.length} Item)
                  </label>
                  <span className="text-[11px] text-gray-400">
                    Klik kolom teks/angka jika perlu koreksi
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#FBF8F8] grid grid-cols-12 gap-2 items-center"
                    >
                      <div className="col-span-12 sm:col-span-6">
                        <input
                          type="text"
                          value={item.nama}
                          onChange={(e) => handleUpdateItem(item.id, 'nama', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-bold text-[#260000] bg-white rounded-lg outline-none"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) => handleUpdateItem(item.id, 'qty', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs font-extrabold text-center text-[#260000] bg-white rounded-lg outline-none"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          value={item.harga}
                          onChange={(e) => handleUpdateItem(item.id, 'harga', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-extrabold text-right text-[#8C0000] bg-white rounded-lg outline-none"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          title="Hapus baris"
                          className="w-7 h-7 rounded-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
                  <select
                    value={newItemType}
                    onChange={(e) => setNewItemType(e.target.value)}
                    className="sm:col-span-3 px-3 py-2 text-xs font-bold bg-[#FBF8F8] rounded-xl text-[#260000] outline-none"
                  >
                    <option value="servis">Jasa Servis</option>
                    <option value="part">Suku Cadang</option>
                  </select>
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="Tambah item terlewat..."
                    className="sm:col-span-5 px-3 py-2 text-xs font-semibold bg-[#FBF8F8] rounded-xl text-[#260000] outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    placeholder="Harga (Rp)"
                    className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-[#FBF8F8] rounded-xl text-[#260000] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddMissingItem}
                    className="sm:col-span-2 py-2 px-3 rounded-xl bg-[#260000] text-[#FFE100] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Baris</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-gray-500 block">
                    Total Nominal Transaksi Nota
                  </span>
                  <span className="text-2xl font-black text-[#8C0000]">
                    {formatRupiah(totalNominal)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={items.length === 0}
                  className="px-6 py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.99] disabled:opacity-45 text-[#260000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Save size={16} />
                  <span>Simpan ke Transaksi Kasir</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {savedOcrRecords.length > 0 && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">Riwayat Input Nota via OCR</h3>
              <p className="text-xs text-gray-400">
                Daftar transaksi lama yang sudah dipindai dan masuk ke sistem kasir
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-red-50 text-[#8C0000] text-xs font-extrabold">
              {savedOcrRecords.length} Nota
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                  <th className="py-2.5 pr-3">No. Nota</th>
                  <th className="py-2.5 px-3">Tgl Nota</th>
                  <th className="py-2.5 px-3">Pelanggan &amp; Motor</th>
                  <th className="py-2.5 px-3">Metode</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 pl-3 text-right">Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {savedOcrRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-gray-50/70">
                    <td className="py-3 pr-3 font-extrabold text-[#8C0000] whitespace-nowrap">
                      {rec.nota}
                    </td>
                    <td className="py-3 px-3 text-xs text-gray-500 whitespace-nowrap">
                      {rec.tanggal}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-[#260000]">{rec.pelanggan}</p>
                      <p className="text-[11px] text-gray-400">{rec.kendaraan}</p>
                    </td>
                    <td className="py-3 px-3 text-xs font-bold text-[#260000]">{rec.metode}</td>
                    <td className="py-3 px-3 text-right font-extrabold text-[#260000] whitespace-nowrap">
                      {formatRupiah(rec.total)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFE100] text-[#260000] text-[10px] font-extrabold">
                        {rec.sumber}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}