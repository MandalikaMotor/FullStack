import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Wrench,
  Box,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Search,
  QrCode,
  Banknote,
  Building2,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  ShieldCheck,
  Sparkles,
  History,
  UserCheck,
  Loader2,
} from 'lucide-react';
import {
  getSpareparts,
  deductSparepartsStock,
  fetchSparepartsFromApi,
} from '../../utils/sparepartStore';
import { formatRupiah } from '../../utils/formatRupiah';
import { getMarketBasketRecommendations } from '../../utils/marketBasketRules';
import api, { getApiErrorMessage, getAuthToken } from '../../services/api';
import FailureBanner from '../../components/FailureBanner';

const CATEGORY_STORAGE_KEY = 'mandalika_sparepart_categories_v1';
const CUSTOMER_HISTORY_KEY = 'mandalika_customer_history_v1';
const TRANSACTIONS_STORAGE_KEY = 'mandalika_transactions_v1';
const DEFAULT_CATEGORIES = ['Mesin', 'Rem', 'Kelistrikan', 'Oli & Cairan', 'Ban & Roda'];

const PAYMENT_METHODS = [
  { id: 'QRIS', label: 'QRIS', icon: QrCode },
  { id: 'Tunai', label: 'Tunai', icon: Banknote },
  { id: 'VA BCA', label: 'Virtual Account', icon: Building2 },
];

const MODAL_SHADOW_STYLE = { boxShadow: '0 22px 55px rgba(0, 0, 0, 0.55)' };

function printReceiptCopy(receipt) {
  if (!receipt || typeof window === 'undefined') return;

  const escapeHtml = (val) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const itemsHtml = (receipt.items || [])
    .map(
      (it) => `
        <div class="item">
          <div class="item-name">${escapeHtml(it.nama)}</div>
          <div class="row muted">
            <span>${escapeHtml(it.qty)} x ${escapeHtml(formatRupiah(it.harga))}</span>
            <span>${escapeHtml(formatRupiah((Number(it.harga) || 0) * (Number(it.qty) || 1)))}</span>
          </div>
        </div>
      `
    )
    .join('');

  const cashHtml =
    receipt.metode === 'Tunai'
      ? `
        <div class="row"><span>Tunai</span><span>${escapeHtml(formatRupiah(receipt.tunai))}</span></div>
        <div class="row"><span>Kembalian</span><span>${escapeHtml(formatRupiah(receipt.kembalian))}</span></div>
      `
      : '';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(receipt.nota)}</title>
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
      <div class="muted">No: ${escapeHtml(receipt.nota)}</div>
      <div class="muted">${escapeHtml(receipt.tanggal || '')}</div>
    </div>
    <div class="hr"></div>
    <div class="row"><span>Kasir</span><span>${escapeHtml(receipt.role)} (${escapeHtml(receipt.kasir)})</span></div>
    <div class="row"><span>Pelanggan</span><span>${escapeHtml(receipt.pelanggan)}</span></div>
    <div class="row"><span>No. HP</span><span>${escapeHtml(receipt.noHp)}</span></div>
    <div class="row"><span>Kendaraan</span><span>${escapeHtml(receipt.kendaraan)}</span></div>
    <div class="row"><span>Metode</span><span>${escapeHtml(receipt.metode)} · LUNAS</span></div>
    <div class="hr"></div>
    ${itemsHtml}
    <div class="hr"></div>
    <div class="row total"><span>TOTAL</span><span>${escapeHtml(formatRupiah(receipt.subtotal))}</span></div>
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

function hasRealBackendToken() {
  const token = getAuthToken();
  return Boolean(token && token !== 'dev-local-token');
}

function normalizePlate(plate) {
  return (plate || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function toInputDateString(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadMidtransSnapScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.snap?.pay) return Promise.resolve(true);

  const clientKey = import.meta.env?.VITE_MIDTRANS_CLIENT_KEY || '';
  if (!clientKey) return Promise.resolve(false);

  const isProd = import.meta.env?.VITE_MIDTRANS_IS_PRODUCTION === 'true';
  const scriptSrc = isProd
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js';

  const existingScript = document.querySelector(`script[src="${scriptSrc}"]`);
  if (existingScript) {
    return new Promise((resolve) => {
      if (window.snap?.pay) {
        resolve(true);
        return;
      }
      existingScript.addEventListener('load', () => resolve(Boolean(window.snap?.pay)), {
        once: true,
      });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = scriptSrc;
    script.setAttribute('data-client-key', clientKey);
    script.async = true;
    script.onload = () => resolve(Boolean(window.snap?.pay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function mapApiMarketBasketRecommendations(payload, cartItems = [], availableSpareparts = [], limit = 3) {
  const rawList = Array.isArray(payload?.recommendations)
    ? payload.recommendations
    : Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.data)
    ? payload.data
    : [];

  if (rawList.length === 0 || !Array.isArray(availableSpareparts) || availableSpareparts.length === 0) {
    return [];
  }

  const cartPartIds = new Set(
    cartItems.filter((item) => item.type === 'part').map((item) => String(item.id))
  );
  const seenPartIds = new Set();
  const mapped = [];

  for (const entry of rawList) {
    const rawName =
      typeof entry === 'string'
        ? entry
        : entry?.item ||
          entry?.nama ||
          entry?.name ||
          entry?.recommended_item ||
          entry?.spare_part_name ||
          '';
    const needle = String(rawName).trim().toLowerCase();
    if (!needle) continue;

    const part = availableSpareparts.find((sp) => {
      if (
        (sp.stok ?? 0) <= 0 ||
        cartPartIds.has(String(sp.id)) ||
        seenPartIds.has(String(sp.id))
      ) {
        return false;
      }
      const spName = String(sp.nama || '').toLowerCase();
      const spCode = String(sp.kode || '').toLowerCase();
      return (
        spName === needle ||
        spCode === needle ||
        spName.includes(needle) ||
        needle.includes(spName)
      );
    });

    if (!part) continue;
    seenPartIds.add(String(part.id));

    const confRaw = typeof entry === 'object' ? entry?.confidence ?? entry?.score : null;
    const confNum = Number(confRaw);
    const confidenceLabel = Number.isFinite(confNum)
      ? `${confNum <= 1 ? Math.round(confNum * 100) : Math.round(confNum)}%`
      : 'Tinggi';

    mapped.push({
      part,
      basedOn:
        (typeof entry === 'object' && (entry?.basedOn || entry?.based_on || entry?.trigger)) ||
        cartItems[0]?.nama ||
        'Keranjang',
      reason:
        (typeof entry === 'object' && entry?.reason) ||
        'Rekomendasi AI berdasarkan pola servis serupa',
      confidence: confidenceLabel,
    });

    if (mapped.length >= limit) break;
  }

  return mapped;
}

const LEGACY_SEED_CUSTOMER_IDS = new Set(['CUST-101', 'CUST-102', 'CUST-103', 'CUST-104']);

function loadCustomerHistory() {
  try {
    const raw = localStorage.getItem(CUSTOMER_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => !LEGACY_SEED_CUSTOMER_IDS.has(item?.id));
  } catch {
    return [];
  }
}

function saveCustomerToHistory({ nama, noHp, motor, platNomor }) {
  const cleanName = (nama || '').trim();
  const cleanPhone = (noHp || '').trim();
  const cleanMotor = (motor || '').trim();
  const cleanPlate = normalizePlate(platNomor);

  if (!cleanName && !cleanPhone && !cleanPlate) return [];

  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const currentList = loadCustomerHistory();
  const matchIdx = currentList.findIndex((item) => {
    const samePlate = cleanPlate && normalizePlate(item.platNomor) === cleanPlate;
    const samePhone =
      cleanPhone && item.noHp.replace(/\D/g, '') === cleanPhone.replace(/\D/g, '');
    const sameName =
      cleanName &&
      item.nama.toLowerCase() === cleanName.toLowerCase() &&
      (!cleanMotor || item.motor.toLowerCase() === cleanMotor.toLowerCase());
    return samePlate || samePhone || sameName;
  });

  let updatedList;
  if (matchIdx >= 0) {
    const existing = currentList[matchIdx];
    const updatedRecord = {
      ...existing,
      nama: cleanName || existing.nama,
      noHp: cleanPhone || existing.noHp,
      motor: cleanMotor || existing.motor,
      platNomor: cleanPlate || existing.platNomor,
      jumlahServis: (existing.jumlahServis || 1) + 1,
      terakhirServis: todayLabel,
    };
    updatedList = [updatedRecord, ...currentList.filter((_, idx) => idx !== matchIdx)];
  } else {
    const newRecord = {
      id: `CUST-${Date.now()}`,
      nama: cleanName || 'Pelanggan Umum',
      noHp: cleanPhone || '-',
      motor: cleanMotor || 'Motor',
      platNomor: cleanPlate || '-',
      jumlahServis: 1,
      terakhirServis: todayLabel,
    };
    updatedList = [newRecord, ...currentList];
  }

  const capped = updatedList.slice(0, 100);
  localStorage.setItem(CUSTOMER_HISTORY_KEY, JSON.stringify(capped));
  return capped;
}

function appendTransactionRecord(trxData, status = 'Lunas') {
  try {
    const now = new Date();
    const record = {
      id: trxData.nota,
      fullId: trxData.nota,
      isoDate: toInputDateString(now),
      tanggal: 'Hari Ini',
      waktu: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      kasir: trxData.kasir || 'Kasir',
      pelanggan: trxData.pelanggan || 'Pelanggan Umum',
      noHp: trxData.noHp || '-',
      kendaraan: trxData.kendaraan || 'Motor',
      metode: trxData.metode || 'Tunai',
      items: (trxData.items || []).map((it) => ({
        id: it.id,
        type: it.type,
        deskripsi: it.nama,
        nama: it.nama,
        qty: Number(it.qty) || 1,
        harga: Number(it.harga) || 0,
      })),
      total: Number(trxData.subtotal) || 0,
      tunaiDiterima: Number(trxData.tunai) || 0,
      status,
    };

    const existing = JSON.parse(localStorage.getItem(TRANSACTIONS_STORAGE_KEY) || '[]');
    const list = Array.isArray(existing) ? existing : [];
    const filtered = list.filter((item) => item?.id !== record.id && item?.fullId !== record.id);
    localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify([record, ...filtered]));
    window.dispatchEvent(new Event('transactions-updated'));
  } catch (err) {
    console.error('Gagal menyimpan riwayat transaksi:', err);
  }
}

async function persistTransactionToBackend(trxData) {
  try {
    const response = await api.post('/transactions', {
      nota: trxData.nota,
      pelanggan: trxData.pelanggan,
      noHp: trxData.noHp,
      motor: trxData.motor,
      platNomor: trxData.platNomor,
      items: trxData.items,
      metode: trxData.metode,
      tunai: trxData.tunai,
    });
    return { ok: true, data: response.data };
  } catch (err) {
    return {
      ok: false,
      error: getApiErrorMessage(err, 'Gagal menyimpan transaksi tunai ke server.'),
    };
  }
}

async function requestMidtransPayment(trxData) {
  if (!hasRealBackendToken()) {
    return {
      ok: false,
      offlineMode: true,
      error: 'Mode lokal/offline: gunakan Tunai atau login ke backend asli untuk QRIS/VA.',
    };
  }

  try {
    const response = await api.post('/payments/create', {
      order_id: trxData.nota,
      gross_amount: trxData.subtotal,
      payment_method: trxData.metode,
      customer_name: trxData.pelanggan,
      customer_phone: trxData.noHp,
      motor: trxData.motor,
      platNomor: trxData.platNomor,
      items: trxData.items,
    });
    return { ok: true, data: response.data };
  } catch (err) {
    return {
      ok: false,
      error: getApiErrorMessage(err, 'Gagal membuat transaksi Midtrans.'),
    };
  }
}

async function fetchMidtransPaymentStatus(orderId) {
  if (!hasRealBackendToken()) return null;
  try {
    const response = await api.get(`/payments/${encodeURIComponent(orderId)}/status`);
    return response.data?.data || null;
  } catch {
    return null;
  }
}

function QrisVisualMatrix({ seedCode }) {
  const safeSeed = String(seedCode || 'MM');
  const hash = safeSeed
    .split('')
    .reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 7), 0);

  const size = 21;
  const cells = [];

  const isFinderZone = (r, c) => {
    if (r < 7 && c < 7) return true;
    if (r < 7 && c >= size - 7) return true;
    if (r >= size - 7 && c < 7) return true;
    if (r >= 8 && r <= 12 && c >= 8 && c <= 12) return true;
    return false;
  };

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinderZone(r, c)) continue;
      const bit = ((r * 31 + c * 17 + hash) ^ (r * c + hash)) % 3 === 0;
      if (bit) {
        cells.push(<rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#260000" />);
      }
    }
  }

  return (
    <svg viewBox="0 0 21 21" className="w-44 h-44 sm:w-48 sm:h-48 mx-auto block">
      <rect width="21" height="21" fill="#FFFFFF" />
      <rect x="0" y="0" width="7" height="7" fill="#260000" />
      <rect x="1" y="1" width="5" height="5" fill="#FFFFFF" />
      <rect x="2" y="2" width="3" height="3" fill="#8C0000" />

      <rect x="14" y="0" width="7" height="7" fill="#260000" />
      <rect x="15" y="1" width="5" height="5" fill="#FFFFFF" />
      <rect x="16" y="2" width="3" height="3" fill="#8C0000" />

      <rect x="0" y="14" width="7" height="7" fill="#260000" />
      <rect x="1" y="15" width="5" height="5" fill="#FFFFFF" />
      <rect x="2" y="16" width="3" height="3" fill="#8C0000" />

      {cells}

      <rect x="8" y="8" width="5" height="5" rx="1" fill="#8C0000" />
      <text
        x="10.5"
        y="11.6"
        textAnchor="middle"
        fill="#FFE100"
        fontSize="3.4"
        fontWeight="900"
        fontFamily="Poppins, sans-serif"
      >
        M
      </text>
    </svg>
  );
}

export default function TransaksiKasir() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || { name: 'Kasir', role: 'kasir' };
    } catch {
      return { name: 'Kasir', role: 'kasir' };
    }
  })();

  const [spareparts, setSpareparts] = useState([]);
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CATEGORIES;
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });

  const [customerHistory, setCustomerHistory] = useState(() => loadCustomerHistory());
  const [activeSuggestField, setActiveSuggestField] = useState(null);
  const [selectedHistoryBadge, setSelectedHistoryBadge] = useState(null);
  const customerBoxRef = useRef(null);

  const [isPartExpanded, setIsPartExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchItem, setSearchItem] = useState('');

  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');

  const [pelanggan, setPelanggan] = useState('');
  const [noHp, setNoHp] = useState('');
  const [motor, setMotor] = useState('');
  const [platNomor, setPlatNomor] = useState('');

  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [cashReceived, setCashReceived] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [qrisModalData, setQrisModalData] = useState(null);
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState(300);
  const [processingModalData, setProcessingModalData] = useState(null);
  const [processingStep, setProcessingStep] = useState('processing');
  const [receiptNota, setReceiptNota] = useState(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [paymentFailed, setPaymentFailed] = useState(null);
  const [apiBasketRecs, setApiBasketRecs] = useState([]);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const triggerPaymentFailure = useCallback(({ mode, code, title, message, trxSnapshot = null }) => {
    setPendingConfirmation(null);
    setQrisModalData(null);
    setProcessingModalData(null);
    setPaymentFailed({
      mode: mode || 'QRIS',
      code: code || 'ERR_PAYMENT_FAILED',
      title: title || 'Pembayaran Gagal',
      message: message || 'Transaksi tidak berhasil diproses.',
      trxSnapshot,
    });
  }, []);

  const loadParts = useCallback(() => {
    try {
      const data = getSpareparts() || [];
      setSpareparts(data);
      const savedCats = localStorage.getItem(CATEGORY_STORAGE_KEY);
      const baseCats = (() => {
        try {
          const parsed = savedCats ? JSON.parse(savedCats) : DEFAULT_CATEGORIES;
          return Array.isArray(parsed) ? parsed : DEFAULT_CATEGORIES;
        } catch {
          return DEFAULT_CATEGORIES;
        }
      })();
      const merged = Array.from(
        new Set([...baseCats, ...data.map((d) => d.kategori).filter(Boolean)])
      );
      setCategories(merged);
    } catch (err) {
      console.error('Gagal memuat data suku cadang:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncParts = () => {
      if (active) loadParts();
    };
    syncParts();

    if (hasRealBackendToken()) {
      fetchSparepartsFromApi().catch(() => {});
    }

    window.addEventListener('spareparts-updated', syncParts);
    return () => {
      active = false;
      window.removeEventListener('spareparts-updated', syncParts);
    };
  }, [loadParts]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (customerBoxRef.current && !customerBoxRef.current.contains(e.target)) {
        setActiveSuggestField(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!qrisModalData) return undefined;
    if (qrisSecondsLeft <= 0) {
      const expireTimer = setTimeout(() => {
        triggerPaymentFailure({
          mode: 'QRIS',
          code: 'ERR_QRIS_EXPIRED',
          title: 'Pembayaran QRIS Kedaluwarsa',
          message: 'Waktu pembayaran QRIS (05:00) telah habis sebelum pembayaran dikonfirmasi.',
          trxSnapshot: qrisModalData,
        });
      }, 0);
      return () => clearTimeout(expireTimer);
    }
    const timer = setInterval(() => {
      setQrisSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [qrisModalData, qrisSecondsLeft, triggerPaymentFailure]);

  const finalizeTransaction = useCallback(
    (trxData, { skipLocalDeduct = false } = {}) => {
      if (!trxData) return;

      try {
        const usedParts = (trxData.items || [])
          .filter((c) => c.type === 'part')
          .map((c) => ({ id: c.id, qty: c.qty }));

        if (!skipLocalDeduct && usedParts.length > 0) {
          deductSparepartsStock(usedParts);
          loadParts();
        }

        if (hasRealBackendToken()) {
          fetchSparepartsFromApi().catch(() => {});
        }

        appendTransactionRecord(trxData, 'Lunas');

        const updatedHistory = saveCustomerToHistory({
          nama: trxData.pelanggan,
          noHp: trxData.noHp,
          motor: trxData.motor,
          platNomor: trxData.platNomor,
        });
        if (updatedHistory.length > 0) {
          setCustomerHistory(updatedHistory);
        }
      } catch (err) {
        console.error('Gagal memproses transaksi atau riwayat pembeli:', err);
      }

      setReceiptNota(trxData);
      setQrisModalData(null);
      setPendingConfirmation(null);
      setProcessingModalData(null);
      setProcessingStep('processing');
      setPaymentFailed(null);
      setShowSuccessPopup(true);

      setCart([]);
      setPelanggan('');
      setNoHp('');
      setMotor('');
      setPlatNomor('');
      setCashReceived('');
      setSelectedHistoryBadge(null);
    },
    [loadParts]
  );

  const finalizeRef = useRef(finalizeTransaction);
  useEffect(() => {
    finalizeRef.current = finalizeTransaction;
  }, [finalizeTransaction]);

  useEffect(() => {
    if (!qrisModalData) return undefined;
    const orderId = qrisModalData.orderId || qrisModalData.nota;
    if (!orderId || !hasRealBackendToken()) return undefined;

    let active = true;
    const poll = async () => {
      const statusData = await fetchMidtransPaymentStatus(orderId);
      if (!active || !statusData) return;
      if (statusData.payment_status === 'paid') {
        finalizeRef.current(qrisModalData, { skipLocalDeduct: true });
      }
    };

    const pollInterval = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(pollInterval);
    };
  }, [qrisModalData]);

  useEffect(() => {
    if (!processingModalData) {
      return undefined;
    }

    const orderId = processingModalData.orderId || processingModalData.nota;
    let active = true;

    const resetStepTimer = setTimeout(() => {
      if (active) setProcessingStep('processing');
    }, 0);

    const verifyTimer = setTimeout(() => {
      if (active) setProcessingStep('verifying');
    }, 900);

    if (!hasRealBackendToken() || !orderId) {
      const offlineTimer = setTimeout(() => {
        if (!active) return;
        const trxToFinish = processingModalData;
        setProcessingModalData(null);
        finalizeRef.current(trxToFinish, { skipLocalDeduct: false });
      }, 2200);
      return () => {
        active = false;
        clearTimeout(resetStepTimer);
        clearTimeout(verifyTimer);
        clearTimeout(offlineTimer);
      };
    }

    const checkStatus = async () => {
      const statusData = await fetchMidtransPaymentStatus(orderId);
      if (!active || !statusData) return;
      if (statusData.payment_status === 'paid') {
        const trxToFinish = processingModalData;
        setProcessingModalData(null);
        finalizeRef.current(trxToFinish, { skipLocalDeduct: true });
      }
    };

    checkStatus();
    const pollInterval = setInterval(checkStatus, 3000);

    return () => {
      active = false;
      clearTimeout(resetStepTimer);
      clearTimeout(verifyTimer);
      clearInterval(pollInterval);
    };
  }, [processingModalData]);

  const formatCountdown = (secs) => {
    const mins = String(Math.floor(secs / 60)).padStart(2, '0');
    const remSecs = String(secs % 60).padStart(2, '0');
    return `${mins}:${remSecs}`;
  };

  const customerSuggestions = useMemo(() => {
    if (!activeSuggestField) return [];
    const keyword =
      activeSuggestField === 'nama'
        ? pelanggan.trim().toLowerCase()
        : activeSuggestField === 'noHp'
        ? noHp.trim().toLowerCase()
        : activeSuggestField === 'motor'
        ? motor.trim().toLowerCase()
        : platNomor.trim().toLowerCase();

    return customerHistory
      .filter((c) => {
        if (!keyword) return true;
        return (
          c.nama.toLowerCase().includes(keyword) ||
          c.noHp.toLowerCase().includes(keyword) ||
          c.motor.toLowerCase().includes(keyword) ||
          c.platNomor.toLowerCase().includes(keyword)
        );
      })
      .slice(0, 5);
  }, [activeSuggestField, pelanggan, noHp, motor, platNomor, customerHistory]);

  const handleSelectCustomerHistory = (record) => {
    setPelanggan(record.nama && record.nama !== 'Pelanggan Umum' ? record.nama : '');
    setNoHp(record.noHp && record.noHp !== '-' ? record.noHp : '');
    setMotor(record.motor && record.motor !== 'Motor' ? record.motor : '');
    setPlatNomor(record.platNomor && record.platNomor !== '-' ? record.platNomor : '');
    setSelectedHistoryBadge(record);
    setActiveSuggestField(null);
  };

  useEffect(() => {
    if (!hasRealBackendToken() || cart.length === 0 || spareparts.length === 0) {
      return undefined;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.post('/ai/market-basket/recommend', {
          items: cart.map((c) => c.nama).filter(Boolean),
          top_k: 3,
        });
        if (!active) return;
        const mapped = mapApiMarketBasketRecommendations(res.data, cart, spareparts, 3);
        setApiBasketRecs(mapped);
      } catch {
        if (active) setApiBasketRecs([]);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cart, spareparts]);

  const basketRecommendations = useMemo(() => {
    if (cart.length === 0) return [];
    if (apiBasketRecs.length > 0) return apiBasketRecs;
    return getMarketBasketRecommendations(cart, spareparts, 3);
  }, [cart, spareparts, apiBasketRecs]);

  const handleAddManualService = () => {
    const trimmedName = serviceName.trim();
    const numericPrice = Number(servicePrice);
    if (!trimmedName || !numericPrice || numericPrice <= 0) return;

    setCart((prev) => [
      ...prev,
      {
        id: `SRV-${Date.now()}`,
        type: 'servis',
        nama: trimmedName,
        harga: numericPrice,
        qty: 1,
        maxStok: 99,
      },
    ]);
    setServiceName('');
    setServicePrice('');
  };

  const addPartToCart = (part) => {
    if (part.stok <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.id === part.id && c.type === 'part');
      if (existing) {
        if (existing.qty >= part.stok) return prev;
        return prev.map((c) =>
          c.id === part.id && c.type === 'part' ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          id: part.id,
          type: 'part',
          nama: part.nama,
          harga: part.harga,
          qty: 1,
          maxStok: part.stok,
        },
      ];
    });
  };

  const getQtyInCart = (partId) => {
    const found = cart.find((c) => c.id === partId && c.type === 'part');
    return found ? found.qty : 0;
  };

  const updateQty = (id, type, delta) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.id === id && c.type === type) {
            const nextQty = Math.min(c.maxStok, c.qty + delta);
            return nextQty > 0 ? { ...c, qty: nextQty } : null;
          }
          return c;
        })
        .filter(Boolean)
    );
  };

  const subtotal = cart.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const kembalian =
    paymentMethod === 'Tunai' ? Math.max(0, (Number(cashReceived) || 0) - subtotal) : 0;

  const handleOpenConfirmation = (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setPaymentFailed(null);
    const now = new Date();
    const randomNum = String(Math.floor(100 + Math.random() * 900));
    const notaCode = `MM-${now.getMonth() + 1}${now.getDate()}-${randomNum}`;
    const paidCash = paymentMethod === 'Tunai' ? Number(cashReceived) || subtotal : subtotal;
    const changeAmount = paymentMethod === 'Tunai' ? Math.max(0, paidCash - subtotal) : 0;

    setPendingConfirmation({
      nota: notaCode,
      tanggal: new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(now),
      kasir: user.name || 'Kasir',
      role: user.role === 'owner' ? 'Owner' : 'Kasir',
      pelanggan: pelanggan.trim() || 'Pelanggan Umum',
      noHp: noHp.trim() || '-',
      motor: motor.trim() || 'Motor',
      platNomor: normalizePlate(platNomor),
      kendaraan: `${motor.trim() || 'Motor'} ${platNomor ? `· ${normalizePlate(platNomor)}` : ''}`,
      items: [...cart],
      subtotal,
      metode: paymentMethod,
      tunai: paidCash,
      kembalian: changeAmount,
    });
  };

  const startPaymentProcessing = (trxData) => {
    setQrisModalData(null);
    setPendingConfirmation(null);
    setProcessingModalData(trxData);
  };

  const handleCheckQrisStatusNow = async (trxData) => {
    if (!trxData || isCheckingStatus) return;
    const orderId = trxData.orderId || trxData.nota;
    if (orderId && hasRealBackendToken()) {
      setIsCheckingStatus(true);
      const statusData = await fetchMidtransPaymentStatus(orderId);
      setIsCheckingStatus(false);
      if (statusData?.payment_status === 'paid') {
        finalizeTransaction(trxData, { skipLocalDeduct: true });
        return;
      }
    }
    startPaymentProcessing(trxData);
  };

  const handleConfirmPayment = async () => {
    if (!pendingConfirmation || isConfirmingPayment) return;

    if (pendingConfirmation.metode === 'QRIS' || pendingConfirmation.metode === 'VA BCA') {
      const selectedMode = pendingConfirmation.metode;
      setIsConfirmingPayment(true);
      const midtransResp = await requestMidtransPayment(pendingConfirmation);
      setIsConfirmingPayment(false);

      if (!midtransResp?.ok) {
        if (selectedMode === 'QRIS') {
          setQrisSecondsLeft(300);
          setQrisModalData({ ...pendingConfirmation });
          setPendingConfirmation(null);
          return;
        }
        startPaymentProcessing({ ...pendingConfirmation });
        return;
      }

      const payload = midtransResp.data || {};
      const orderId = payload.order_id || pendingConfirmation.nota;
      const snapToken = payload.snap_token;
      const redirectUrl = payload.redirect_url || '';

      if (snapToken) {
        await loadMidtransSnapScript();
      }

      if (snapToken && window.snap?.pay) {
        const trx = {
          ...pendingConfirmation,
          nota: orderId,
          orderId,
          redirectUrl,
        };
        setPendingConfirmation(null);
        window.snap.pay(snapToken, {
          onSuccess: () => finalizeTransaction(trx, { skipLocalDeduct: true }),
          onPending: () => {
            appendTransactionRecord(trx, 'Menunggu');
            startPaymentProcessing(trx);
          },
          onError: () =>
            triggerPaymentFailure({
              mode: selectedMode,
              code: selectedMode === 'QRIS' ? 'ERR_QRIS_PAYMENT' : 'ERR_MIDTRANS_VA',
              title: `Pembayaran ${selectedMode} Gagal`,
              message: `Transaksi ${selectedMode} ditolak atau gagal diproses Midtrans.`,
              trxSnapshot: trx,
            }),
        });
        return;
      }

      if (selectedMode === 'QRIS') {
        setQrisSecondsLeft(300);
        setQrisModalData({
          ...pendingConfirmation,
          nota: orderId,
          orderId,
          redirectUrl,
          qrImageUrl: payload.qr_url || payload.actions?.[0]?.url || '',
          vaNumber: payload.va_number || '',
        });
        setPendingConfirmation(null);
        return;
      }

      startPaymentProcessing({
        ...pendingConfirmation,
        nota: orderId,
        orderId,
        redirectUrl,
        vaNumber: payload.va_number || '',
      });
      return;
    }

    if (hasRealBackendToken()) {
      setIsConfirmingPayment(true);
      const cashResp = await persistTransactionToBackend(pendingConfirmation);
      setIsConfirmingPayment(false);

      if (cashResp?.ok) {
        finalizeTransaction(
          {
            ...pendingConfirmation,
            nota: cashResp.data?.data?.id || pendingConfirmation.nota,
          },
          { skipLocalDeduct: true }
        );
        return;
      }
    }

    finalizeTransaction(pendingConfirmation, { skipLocalDeduct: false });
  };

  const closeSuccessModal = () => {
    setShowSuccessPopup(false);
    setReceiptNota(null);
  };

  const filterPills = ['Semua', ...categories];

  const filteredParts = spareparts.filter((part) => {
    const matchSearch =
      part.nama.toLowerCase().includes(searchItem.toLowerCase()) ||
      part.kategori.toLowerCase().includes(searchItem.toLowerCase());
    const matchCategory = selectedCategory === 'Semua' || part.kategori === selectedCategory;
    return matchSearch && matchCategory;
  });

  const renderSuggestionDropdown = (field) => {
    if (activeSuggestField !== field || customerSuggestions.length === 0) return null;

    return (
      <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white rounded-lg border border-[#8C0000]/35 shadow-[0_10px_25px_rgba(38,0,0,0.14)] py-1 max-h-60 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[#8C0000] bg-[#FFE100]/25 border-b border-[#260000]/10 flex items-center justify-between">
          <span className="inline-flex items-center gap-1">
            <History size={11} />
            <span>Riwayat Pembeli Sebelumnya</span>
          </span>
          <span className="text-[#260000]/60 font-semibold">Klik isi otomatis</span>
        </div>

        {customerSuggestions.map((rec) => (
          <button
            key={rec.id}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleSelectCustomerHistory(rec);
            }}
            className="w-full px-3 py-2 text-left hover:bg-[#FFE100]/20 transition-colors flex items-center justify-between gap-2 border-b last:border-b-0 border-[#260000]/8 cursor-pointer outline-none"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-[#260000] truncate">{rec.nama}</span>
                {rec.platNomor && rec.platNomor !== '-' && (
                  <span className="px-1.5 py-0.5 rounded bg-[#260000] text-[#FFE100] text-[10px] font-extrabold tracking-wide">
                    {rec.platNomor}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#260000]/70 truncate mt-0.5">
                {rec.motor} · {rec.noHp}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[10px] font-extrabold text-[#8C0000]">
                {rec.jumlahServis}x servis
              </span>
              <span className="block text-[10px] text-[#260000]/55">{rec.terakhirServis}</span>
            </div>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-[#260000]">Pembayaran Kasir</h2>
        <p className="text-xs text-[#260000]/65 mt-0.5">
          Input jasa servis manual, pilih suku cadang, dan selesaikan pembayaran pelanggan
        </p>
      </div>

      <FailureBanner
        visible={Boolean(paymentFailed)}
        badge={paymentFailed?.mode === 'QRIS' ? 'QRIS GAGAL' : 'VA GAGAL'}
        code={paymentFailed?.code}
        title={paymentFailed?.title || 'Pembayaran Gagal'}
        message={paymentFailed?.message || ''}
        retryLabel={paymentFailed?.mode === 'QRIS' ? 'Buat Ulang QRIS' : 'Coba VA Lagi'}
        onRetry={() => {
          const failedMode = paymentFailed?.mode;
          const snapshot = paymentFailed?.trxSnapshot;
          setPaymentFailed(null);
          if (failedMode === 'QRIS' && (snapshot?.subtotal || subtotal) > 0) {
            setQrisSecondsLeft(300);
            setQrisModalData({
              ...(snapshot || {}),
              nota: snapshot?.nota || `MM-RETRY-${Date.now().toString().slice(-4)}`,
              pelanggan: snapshot?.pelanggan || pelanggan.trim() || 'Pelanggan Umum',
              items: snapshot?.items || [...cart],
              subtotal: snapshot?.subtotal || subtotal,
            });
          } else if (failedMode === 'VA BCA' && (snapshot?.subtotal || subtotal) > 0) {
            setProcessingModalData({
              ...(snapshot || {}),
              nota: snapshot?.nota || `MM-RETRY-${Date.now().toString().slice(-4)}`,
              pelanggan: snapshot?.pelanggan || pelanggan.trim() || 'Pelanggan Umum',
              items: snapshot?.items || [...cart],
              metode: 'VA BCA',
              subtotal: snapshot?.subtotal || subtotal,
            });
          }
        }}
        secondaryLabel="Bayar Tunai"
        onSecondary={() => {
          setPaymentFailed(null);
          setPaymentMethod('Tunai');
        }}
        onDismiss={() => setPaymentFailed(null)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div
            ref={customerBoxRef}
            className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-visible transition-all duration-200"
          >
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between gap-2 rounded-t-xl">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[#260000] text-sm">
                  Data Pelanggan &amp; Kendaraan
                </h3>
                {selectedHistoryBadge && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFE100] text-[#260000] text-[10px] font-extrabold">
                    <UserCheck size={11} className="text-[#8C0000]" />
                    <span>Pelanggan Lama ({selectedHistoryBadge.jumlahServis}x)</span>
                  </span>
                )}
              </div>
              <span className="text-[11px] text-[#260000]/55">
                Ketik untuk cari riwayat pembeli
              </span>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="relative">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  value={pelanggan}
                  onFocus={() => setActiveSuggestField('nama')}
                  onChange={(e) => {
                    setPelanggan(e.target.value);
                    setSelectedHistoryBadge(null);
                    setActiveSuggestField('nama');
                  }}
                  placeholder="Masukkan nama pelanggan"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-medium text-[#260000] outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                />
                {renderSuggestionDropdown('nama')}
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Nomor WhatsApp / HP
                </label>
                <input
                  type="text"
                  value={noHp}
                  onFocus={() => setActiveSuggestField('noHp')}
                  onChange={(e) => {
                    setNoHp(e.target.value);
                    setSelectedHistoryBadge(null);
                    setActiveSuggestField('noHp');
                  }}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-medium text-[#260000] outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                />
                {renderSuggestionDropdown('noHp')}
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Tipe Motor
                </label>
                <input
                  type="text"
                  value={motor}
                  onFocus={() => setActiveSuggestField('motor')}
                  onChange={(e) => {
                    setMotor(e.target.value);
                    setSelectedHistoryBadge(null);
                    setActiveSuggestField('motor');
                  }}
                  placeholder="Contoh: Honda Vario 125"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-medium text-[#260000] outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                />
                {renderSuggestionDropdown('motor')}
              </div>

              <div className="relative">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Nomor Polisi (Plat)
                </label>
                <input
                  type="text"
                  value={platNomor}
                  onFocus={() => setActiveSuggestField('platNomor')}
                  onChange={(e) => {
                    setPlatNomor(e.target.value);
                    setSelectedHistoryBadge(null);
                    setActiveSuggestField('platNomor');
                  }}
                  placeholder="DR 1234 AB"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border-2 border-[#260000]/25 rounded-lg font-extrabold tracking-wider uppercase text-[#260000] outline-none transition-all duration-150 focus:border-[#8C0000]"
                />
                {renderSuggestionDropdown('platNomor')}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden transition-all duration-200">
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                <Wrench size={15} />
              </div>
              <div>
                <h3 className="font-bold text-[#260000] text-sm">Input Biaya Jasa Servis</h3>
                <p className="text-[11px] text-[#260000]/60">
                  Isi manual nama pekerjaan servis dan tarif jasa sesuai kesepakatan
                </p>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Nama Jasa / Pekerjaan
                </label>
                <input
                  type="text"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddManualService();
                    }
                  }}
                  placeholder="Contoh: Servis CVT & setel klep"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-medium text-[#260000] outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#260000] mb-1">
                  Biaya Jasa (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={servicePrice}
                  onChange={(e) => setServicePrice(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddManualService();
                    }
                  }}
                  placeholder="75000"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-bold text-[#260000] tabular-nums outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddManualService}
                  disabled={!serviceName.trim() || Number(servicePrice) <= 0}
                  className="w-full h-[38px] px-3 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] disabled:opacity-45 text-[#260000] font-bold text-xs inline-flex items-center justify-center gap-1 transition-all duration-150 cursor-pointer outline-none"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden transition-all duration-200">
            <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                  <Box size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-[#260000] text-sm">Suku Cadang Gudang</h3>
                  <p className="text-[11px] text-[#260000]/60">
                    Buka katalog di bawah untuk mencari dan memilih suku cadang
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPartExpanded((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] text-[#260000] font-bold text-xs shadow-2xs transition-all duration-150 cursor-pointer shrink-0 outline-none"
              >
                <Box size={15} />
                <span>{isPartExpanded ? 'Tutup Katalog' : 'Pilih Suku Cadang'}</span>
                {isPartExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>

            {isPartExpanded && (
              <div className="px-5 pb-5 pt-3 border-t border-[#260000]/10 space-y-3">
                <div className="space-y-2.5">
                  <div className="relative w-full">
                    <Search size={15} className="absolute left-3.5 top-2.5 text-[#260000]/45" />
                    <input
                      type="text"
                      value={searchItem}
                      onChange={(e) => setSearchItem(e.target.value)}
                      placeholder="Cari nama suku cadang atau kategori..."
                      className="w-full pl-9 pr-4 py-2 text-xs bg-[#F4F5F7] border border-[#260000]/15 rounded-lg font-medium text-[#260000] outline-none transition-all duration-150 focus:bg-white focus:border-[#8C0000]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {filterPills.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-bold active:scale-95 transition-all duration-150 cursor-pointer outline-none ${
                          selectedCategory === cat
                            ? 'bg-[#260000] text-[#FFE100]'
                            : 'bg-[#F4F5F7] text-[#260000] hover:bg-[#FFE100]/30'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-96 overflow-y-auto pr-1">
                  {filteredParts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#260000]/55 font-semibold bg-[#F4F5F7] rounded-lg border border-dashed border-[#260000]/15">
                      Tidak ada suku cadang yang sesuai dengan pencarian atau kategori.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredParts.map((part) => {
                        const inCartQty = getQtyInCart(part.id);
                        const isLow = part.stok < part.minStok;
                        const habis = part.stok <= 0 || inCartQty >= part.stok;

                        return (
                          <div
                            key={part.id}
                            className={`p-3 rounded-lg border flex items-center justify-between gap-2.5 transition-all duration-150 ${
                              habis
                                ? 'bg-[#F4F5F7] border-[#260000]/10 opacity-60'
                                : isLow
                                ? 'bg-[#FFE100]/15 border-[#8C0000]/35 hover:border-[#8C0000]'
                                : 'bg-[#F4F5F7] border-[#260000]/12 hover:border-[#8C0000]/45'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold uppercase text-[#8C0000] truncate">
                                  {part.kategori}
                                </span>
                                {isLow && part.stok > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#FFE100] text-[#8C0000] text-[9px] font-extrabold animate-pulse">
                                    Menipis
                                  </span>
                                )}
                              </div>
                              <p className="font-bold text-xs text-[#260000] truncate mt-0.5">
                                {part.nama}
                              </p>
                              <p className="text-[11px] text-[#260000]/65 mt-0.5">
                                Stok:{' '}
                                <span
                                  className={`font-bold ${
                                    isLow ? 'text-[#8C0000]' : 'text-[#260000]'
                                  }`}
                                >
                                  {part.stok} pcs
                                </span>
                                {inCartQty > 0 && (
                                  <span className="ml-1.5 text-[#8C0000] font-extrabold">
                                    · Di nota: {inCartQty}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs font-extrabold text-[#8C0000] tabular-nums mt-0.5">
                                {formatRupiah(part.harga)}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={habis}
                              onClick={() => addPartToCart(part)}
                              title={habis ? 'Stok habis atau maksimal di nota' : 'Tambah ke nota'}
                              className="w-8 h-8 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-95 disabled:bg-[#260000]/15 text-[#260000] flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer outline-none"
                            >
                              <Plus size={16} strokeWidth={2.5} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleOpenConfirmation}
          className="lg:col-span-5 bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden transition-all duration-200"
        >
          <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-[#260000] text-sm">Rincian Nota Kasir</h3>
              <p className="text-[11px] text-[#260000]/60">Jasa servis &amp; suku cadang terpilih</p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#FFE100]/35 text-[#8C0000] text-xs font-extrabold tabular-nums">
              {cart.reduce((s, i) => s + i.qty, 0)} Item
            </span>
          </div>

          <div className="p-5 space-y-4">
            {cart.length === 0 ? (
              <div className="py-16 px-5 rounded-lg bg-[#F4F5F7] border border-dashed border-[#260000]/15 text-center text-xs text-[#260000]/60 font-medium transition-all duration-200">
                Belum ada item di nota. Input jasa servis manual atau klik{' '}
                <span className="text-[#260000] font-bold">Pilih Suku Cadang</span>.
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="px-3.5 py-2.5 rounded-lg bg-[#F4F5F7] border border-[#260000]/12 flex items-center justify-between gap-2 transition-all duration-200"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-[#8C0000]">
                        {item.type === 'servis' ? 'Jasa Servis' : 'Suku Cadang'}
                      </span>
                      <p className="font-bold text-xs sm:text-sm text-[#260000] truncate">
                        {item.nama}
                      </p>
                      <p className="text-xs font-extrabold text-[#8C0000] tabular-nums">
                        {formatRupiah(item.harga * item.qty)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.type === 'part' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.type, -1)}
                            className="w-6 h-6 rounded bg-white border border-[#260000]/15 text-[#260000] font-bold text-xs hover:bg-[#FFE100]/30 active:scale-95 transition-all duration-150 cursor-pointer outline-none"
                          >
                            -
                          </button>
                          <span className="w-5 text-center text-xs font-bold tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.type, 1)}
                            className="w-6 h-6 rounded bg-[#FFE100] text-[#260000] font-bold text-xs hover:bg-[#f2d500] active:scale-95 transition-all duration-150 cursor-pointer outline-none"
                          >
                            +
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.type, -item.qty)}
                        title="Hapus dari nota"
                        className="w-6 h-6 rounded bg-[#8C0000]/10 text-[#8C0000] hover:bg-[#8C0000] hover:text-white active:scale-95 inline-flex items-center justify-center ml-0.5 transition-all duration-150 cursor-pointer outline-none"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {basketRecommendations.length > 0 && (
              <div className="p-3.5 rounded-lg bg-[#FFE100]/20 border border-[#8C0000]/25 space-y-2.5 transition-all duration-200">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                      <Sparkles size={13} />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-[#260000] leading-tight">
                        Rekomendasi Pasangan Barang
                      </p>
                      <p className="text-[10px] text-[#260000]/65">
                        Sering dibeli bersamaan (Market Basket)
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#FFE100] text-[#260000] text-[10px] font-extrabold">
                    Saran Paket
                  </span>
                </div>

                <div className="space-y-1.5">
                  {basketRecommendations.map((rec) => (
                    <div
                      key={rec.part.id}
                      className="p-2.5 rounded-md bg-white border border-[#260000]/12 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-extrabold text-[#8C0000] bg-[#FFE100]/35 px-1.5 py-0.5 rounded">
                            Cocok {rec.confidence}
                          </span>
                          <span className="text-[10px] text-[#260000]/55 truncate">
                            dari {rec.basedOn}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#260000] truncate mt-0.5">
                          {rec.part.nama}
                        </p>
                        <p className="text-[11px] text-[#260000]/65 truncate">{rec.reason}</p>
                        <p className="text-xs font-extrabold text-[#8C0000] tabular-nums mt-0.5">
                          {formatRupiah(rec.part.harga)}{' '}
                          <span className="text-[10px] font-medium text-[#260000]/55">
                            · Stok {rec.part.stok}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => addPartToCart(rec.part)}
                        className="px-2.5 py-1.5 rounded-md bg-[#8C0000] hover:bg-[#4A0000] active:scale-95 text-white font-bold text-[11px] inline-flex items-center gap-1 shrink-0 transition-all cursor-pointer outline-none"
                      >
                        <Plus size={12} strokeWidth={2.5} />
                        <span>Tambah</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#260000]">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = pm.icon;
                  const selected = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`p-2.5 rounded-lg border text-left active:scale-[0.98] transition-all duration-150 cursor-pointer outline-none ${
                        selected
                          ? 'bg-[#8C0000] text-white border-[#8C0000]'
                          : 'bg-white text-[#260000] border-[#260000]/15 hover:border-[#8C0000]/45'
                      }`}
                    >
                      <Icon
                        size={16}
                        className={selected ? 'text-[#FFE100]' : 'text-[#8C0000]'}
                      />
                      <p className="font-bold text-xs mt-1 truncate">{pm.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentMethod === 'Tunai' && (
              <div className="p-3.5 rounded-lg bg-[#F4F5F7] border border-[#260000]/12 space-y-2 transition-all duration-200">
                <label className="block text-xs font-semibold text-[#260000]">
                  Uang Tunai Diterima (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder={String(subtotal || 100000)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#260000]/15 rounded-lg font-extrabold text-[#260000] tabular-nums outline-none transition-all duration-150 focus:border-[#8C0000]"
                />
                <div className="flex justify-between text-xs font-bold pt-1">
                  <span className="text-[#260000]/65">Kembalian</span>
                  <span className="text-[#8C0000] font-extrabold tabular-nums">
                    {formatRupiah(kembalian)}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-3.5 border-t border-[#260000]/10 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#260000]/65">Total Tagihan</span>
                <span className="text-2xl font-extrabold text-[#8C0000] tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={cart.length === 0 || isConfirmingPayment}
                className="w-full h-11 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.99] disabled:opacity-45 text-[#260000] font-extrabold text-xs sm:text-sm shadow-2xs transition-all duration-150 cursor-pointer outline-none"
              >
                {isConfirmingPayment ? 'Memproses...' : 'Proses & Cetak Nota Pembayaran'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {pendingConfirmation && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="konfirmasi-pembayaran-title"
        >
          <div
            style={MODAL_SHADOW_STYLE}
            className="animate-modal-panel w-full max-w-md rounded-3xl bg-[#260000] overflow-hidden outline-none"
          >
            <div className="bg-[#260000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle size={20} className="text-[#FFE100] shrink-0" />
                <div>
                  <h3 id="konfirmasi-pembayaran-title" className="font-extrabold text-sm">
                    Konfirmasi Pembayaran
                  </h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    Pastikan rincian pembayaran sudah benar sebelum diproses
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                aria-label="Tutup konfirmasi pembayaran"
                className="p-1 rounded-md bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="bg-white rounded-t-3xl p-5 space-y-3 text-xs">
              <div className="bg-[#F4F5F7] border border-[#260000]/12 p-3.5 rounded-lg space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Pelanggan</span>
                  <span className="font-bold text-[#260000]">{pendingConfirmation.pelanggan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Kendaraan</span>
                  <span className="font-bold text-[#260000]">{pendingConfirmation.kendaraan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Metode Bayar</span>
                  <span className="font-extrabold text-[#8C0000]">{pendingConfirmation.metode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Diproses Oleh</span>
                  <span className="font-bold text-[#260000]">
                    {pendingConfirmation.role} ({pendingConfirmation.kasir})
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#260000]/10 max-h-36 overflow-y-auto">
                {pendingConfirmation.items.map((it) => (
                  <div key={`${it.type}-${it.id}`} className="py-1.5 flex justify-between">
                    <span>
                      {it.nama} <span className="text-[#260000]/55">x{it.qty}</span>
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(it.harga * it.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#260000]/10 space-y-1">
                <div className="flex justify-between text-sm font-extrabold text-[#8C0000]">
                  <span>Total Tagihan</span>
                  <span className="tabular-nums">{formatRupiah(pendingConfirmation.subtotal)}</span>
                </div>
                {pendingConfirmation.metode === 'Tunai' && (
                  <>
                    <div className="flex justify-between text-xs text-[#260000]/70 font-semibold">
                      <span>Uang Tunai Diterima</span>
                      <span className="tabular-nums">{formatRupiah(pendingConfirmation.tunai)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-bold text-[#8C0000]">
                      <span>Kembalian</span>
                      <span className="tabular-nums">
                        {formatRupiah(pendingConfirmation.kembalian)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirmation(null)}
                  className="flex-1 h-9 rounded-lg bg-[#F4F5F7] hover:bg-[#260000]/10 active:scale-[0.98] text-[#260000] font-bold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={isConfirmingPayment}
                  onClick={handleConfirmPayment}
                  className="flex-1 h-9 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] disabled:opacity-50 text-[#260000] font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  {isConfirmingPayment
                    ? 'Memproses...'
                    : pendingConfirmation.metode === 'QRIS'
                    ? 'Tampilkan Kode QRIS'
                    : pendingConfirmation.metode === 'VA BCA'
                    ? 'Verifikasi Virtual Account'
                    : 'Ya, Konfirmasi Pembayaran'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {qrisModalData && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-qris-title"
        >
          <div
            style={MODAL_SHADOW_STYLE}
            className="animate-modal-panel w-full max-w-md rounded-3xl bg-[#8C0000] overflow-hidden outline-none"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
                  <QrCode size={19} />
                </div>
                <div>
                  <h3 id="scan-qris-title" className="font-extrabold text-sm leading-tight">
                    Scan Kode QRIS
                  </h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    Arahkan kamera aplikasi pembayaran ke kode QR
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQrisModalData(null)}
                aria-label="Batalkan pembayaran QRIS"
                className="p-1 rounded-md bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="bg-white rounded-t-3xl p-5 space-y-3.5">
              <div className="text-center space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FFE100] text-[#260000] text-[10px] font-extrabold tracking-wide">
                  <ShieldCheck size={12} className="text-[#8C0000]" />
                  <span>QRIS STANDAR PEMBAYARAN NASIONAL</span>
                </span>
                <h4 className="text-sm font-black text-[#260000] pt-1">
                  MANDALIKA MOTOR BENGKEL
                </h4>
                <p className="text-[11px] text-[#260000]/60 font-semibold">
                  Nota {qrisModalData.nota}
                </p>
              </div>

              <div className="bg-[#F4F5F7] border border-[#8C0000]/20 rounded-xl p-4 flex flex-col items-center justify-center">
                <div className="bg-white p-3 rounded-lg border-2 border-[#8C0000]/25">
                  {qrisModalData.qrImageUrl ? (
                    <img
                      src={qrisModalData.qrImageUrl}
                      alt="QRIS Midtrans"
                      className="w-44 h-44 sm:w-48 sm:h-48 object-contain mx-auto"
                    />
                  ) : (
                    <QrisVisualMatrix seedCode={qrisModalData.nota} />
                  )}
                </div>

                <div className="mt-3 text-center">
                  <p className="text-[10px] font-extrabold text-[#260000]/65 uppercase">
                    Total Pembayaran QRIS
                  </p>
                  <p className="text-2xl font-extrabold text-[#8C0000] tabular-nums mt-0.5">
                    {formatRupiah(qrisModalData.subtotal)}
                  </p>
                  <p className="text-[11px] text-[#260000]/70 mt-0.5">
                    Pelanggan:{' '}
                    <span className="font-bold text-[#260000]">{qrisModalData.pelanggan}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#FFE100]/25 border border-[#8C0000]/25 text-xs">
                <div className="flex items-center gap-2 text-[#260000] font-bold">
                  <Clock size={14} className="text-[#8C0000]" />
                  <span>Menunggu pembayaran</span>
                </div>
                <span className="px-2.5 py-0.5 rounded bg-[#260000] text-[#FFE100] font-extrabold text-xs tabular-nums">
                  {formatCountdown(qrisSecondsLeft)}
                </span>
              </div>

              <div className="pt-1 flex flex-col gap-2">
                {qrisModalData.redirectUrl && (
                  <a
                    href={qrisModalData.redirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-9 rounded-lg bg-[#260000] hover:bg-[#8C0000] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                  >
                    Buka Halaman Pembayaran Midtrans
                  </a>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setQrisModalData(null)}
                    className="flex-1 h-9 rounded-lg bg-[#F4F5F7] hover:bg-[#260000]/10 active:scale-[0.98] text-[#260000] font-bold text-xs transition-all duration-150 cursor-pointer outline-none"
                  >
                    Ganti Metode
                  </button>
                  <button
                    type="button"
                    disabled={isCheckingStatus}
                    onClick={() => handleCheckQrisStatusNow(qrisModalData)}
                    className="flex-2 h-9 px-3 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] disabled:opacity-50 text-[#260000] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all duration-150 cursor-pointer outline-none"
                  >
                    <CheckCircle2 size={14} />
                    <span>{isCheckingStatus ? 'Mengecek...' : 'Cek Status Pembayaran'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {processingModalData && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proses-pembayaran-title"
        >
          <div
            style={MODAL_SHADOW_STYLE}
            className="animate-modal-panel w-full max-w-sm rounded-3xl bg-[#260000] overflow-hidden outline-none"
          >
            <div className="bg-[#260000] text-white px-5 py-4 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FFE100]/15 text-[#FFE100] flex items-center justify-center shrink-0">
                {processingModalData.metode === 'QRIS' ? (
                  <QrCode size={18} />
                ) : (
                  <Building2 size={18} />
                )}
              </div>
              <div>
                <h3 id="proses-pembayaran-title" className="font-extrabold text-sm">
                  {processingModalData.metode === 'QRIS'
                    ? 'Verifikasi Pembayaran QRIS'
                    : 'Verifikasi Virtual Account'}
                </h3>
                <p className="text-[11px] text-[#FFE100] font-semibold">
                  No. Nota: {processingModalData.nota}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-t-3xl p-6 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-[#8C0000]/10 flex items-center justify-center">
                <Loader2 size={36} className="text-[#8C0000] animate-spin" />
              </div>

              <div>
                <h4 className="text-base font-extrabold text-[#260000]">
                  {processingStep === 'processing'
                    ? 'Memproses Pembayaran...'
                    : 'Memverifikasi Transaksi...'}
                </h4>
                <p className="text-xs text-[#260000]/65 mt-1">
                  {processingStep === 'processing'
                    ? `Menghubungkan ke layanan ${
                        processingModalData.metode === 'QRIS' ? 'QRIS' : 'BCA Virtual Account'
                      }`
                    : 'Mengecek status pelunasan dari Payment Gateway'}
                </p>
              </div>

              <div className="h-2 w-full rounded-full bg-[#F4F5F7] overflow-hidden">
                <div
                  className={`h-full rounded-full bg-[#8C0000] transition-all duration-700 ${
                    processingStep === 'processing' ? 'w-1/2' : 'w-5/6'
                  }`}
                />
              </div>

              <div className="bg-[#F4F5F7] border border-[#260000]/12 p-3.5 rounded-xl text-left text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Pelanggan</span>
                  <span className="font-bold text-[#260000]">{processingModalData.pelanggan}</span>
                </div>
                {processingModalData.vaNumber && (
                  <div className="flex justify-between">
                    <span className="text-[#260000]/65">No. VA</span>
                    <span className="font-mono font-extrabold text-[#260000]">
                      {processingModalData.vaNumber}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#260000]/10 pt-1.5">
                  <span className="text-[#260000]/65 font-semibold">Total Tagihan</span>
                  <span className="font-extrabold text-[#8C0000] tabular-nums">
                    {formatRupiah(processingModalData.subtotal)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {processingModalData.redirectUrl && (
                  <a
                    href={processingModalData.redirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-9 rounded-lg bg-[#260000] hover:bg-[#8C0000] text-white font-bold text-xs inline-flex items-center justify-center transition"
                  >
                    Buka Halaman Pembayaran Midtrans
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setProcessingModalData(null)}
                  className="w-full h-9 rounded-lg bg-[#F4F5F7] hover:bg-gray-200 text-[#260000] font-bold text-xs transition cursor-pointer outline-none"
                >
                  Tutup &amp; Lanjutkan Nanti
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSuccessPopup && receiptNota && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pembayaran-berhasil-title"
        >
          <div
            style={MODAL_SHADOW_STYLE}
            className="animate-modal-panel w-full max-w-md rounded-3xl bg-[#8C0000] overflow-hidden outline-none"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={22} className="text-[#FFE100] shrink-0" />
                <div>
                  <h3 id="pembayaran-berhasil-title" className="font-extrabold text-sm">
                    Pembayaran Berhasil
                  </h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    No. Nota: {receiptNota.nota} · Diproses oleh {receiptNota.role} (
                    {receiptNota.kasir})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSuccessModal}
                aria-label="Tutup notifikasi pembayaran berhasil"
                className="p-1 rounded-md bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="bg-white rounded-t-3xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#F4F5F7] border border-[#260000]/12 text-[#260000] font-bold">
                <span>Status Pembayaran</span>
                <span className="px-2.5 py-0.5 rounded bg-[#FFE100] text-[#260000] text-[11px] font-extrabold">
                  LUNAS · {receiptNota.metode}
                </span>
              </div>

              <div className="bg-[#F4F5F7] border border-[#260000]/12 p-3.5 rounded-lg space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Pelanggan</span>
                  <span className="font-bold text-[#260000]">{receiptNota.pelanggan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">No. WhatsApp</span>
                  <span className="font-bold text-[#260000]">{receiptNota.noHp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#260000]/65">Kendaraan</span>
                  <span className="font-bold text-[#260000]">{receiptNota.kendaraan}</span>
                </div>
              </div>

              <div className="divide-y divide-[#260000]/10 max-h-40 overflow-y-auto">
                {receiptNota.items.map((it) => (
                  <div key={`${it.type}-${it.id}`} className="py-2 flex justify-between">
                    <span>
                      {it.nama} <span className="text-[#260000]/55">x{it.qty}</span>
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(it.harga * it.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#260000]/10 space-y-1">
                <div className="flex justify-between text-sm font-extrabold text-[#8C0000]">
                  <span>Total Lunas</span>
                  <span className="tabular-nums">{formatRupiah(receiptNota.subtotal)}</span>
                </div>
                {receiptNota.metode === 'Tunai' && (
                  <div className="flex justify-between text-xs font-bold text-[#8C0000]">
                    <span>Kembalian</span>
                    <span className="tabular-nums">{formatRupiah(receiptNota.kembalian)}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => printReceiptCopy(receiptNota)}
                  className="flex-1 h-9 rounded-lg bg-[#260000] hover:bg-[#4A0000] active:scale-[0.98] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer outline-none"
                >
                  <Printer size={14} />
                  <span>Cetak Struk</span>
                </button>
                <button
                  type="button"
                  onClick={closeSuccessModal}
                  className="flex-1 h-9 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] text-[#260000] font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  Transaksi Baru
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}