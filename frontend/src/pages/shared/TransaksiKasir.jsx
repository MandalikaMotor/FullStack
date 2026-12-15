import { useState, useEffect, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import { getSpareparts } from '../../services/sparepartService';
import { createTransaction, getTransactionDetail, getPaymentStatus } from '../../services/transactionService';
import { formatRupiah } from '../../utils/formatRupiah';
import { getMarketBasketRecommendations } from '../../utils/marketBasketRules';

const CATEGORY_STORAGE_KEY = 'mandalika_sparepart_categories_v1';
const CUSTOMER_HISTORY_KEY = 'mandalika_customer_history_v1';
const DEFAULT_CATEGORIES = ['Mesin', 'Rem', 'Kelistrikan', 'Oli & Cairan', 'Ban & Roda'];

const SEED_CUSTOMERS = [
  {
    id: 'CUST-101',
    nama: 'Pak Rahman',
    noHp: '0812-3456-7890',
    motor: 'Honda Vario 125',
    platNomor: 'DR 4512 MN',
    jumlahServis: 4,
    terakhirServis: '12 Nov 2026',
  },
  {
    id: 'CUST-102',
    nama: 'Bu Sari',
    noHp: '0813-8821-4409',
    motor: 'Honda Beat Street',
    platNomor: 'DR 2190 KL',
    jumlahServis: 3,
    terakhirServis: '28 Nov 2026',
  },
  {
    id: 'CUST-103',
    nama: 'Pak Joko',
    noHp: '0852-9012-3318',
    motor: 'Yamaha NMAX 155',
    platNomor: 'DR 8831 OP',
    jumlahServis: 6,
    terakhirServis: '04 Des 2026',
  },
  {
    id: 'CUST-104',
    nama: 'Dewi Anggraini',
    noHp: '0878-6543-2190',
    motor: 'Honda Vario 150',
    platNomor: 'DR 3044 QR',
    jumlahServis: 2,
    terakhirServis: '09 Des 2026',
  },
];

const PAYMENT_METHODS = [
  { id: 'QRIS', label: 'QRIS', icon: QrCode },
  { id: 'Tunai', label: 'Tunai', icon: Banknote },
  { id: 'VA BCA', label: 'Virtual Account', icon: Building2 },
];

function normalizePlate(plate) {
  return (plate || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function loadCustomerHistory() {
  try {
    const raw = localStorage.getItem(CUSTOMER_HISTORY_KEY);
    if (!raw) {
      localStorage.setItem(CUSTOMER_HISTORY_KEY, JSON.stringify(SEED_CUSTOMERS));
      return SEED_CUSTOMERS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_CUSTOMERS;
  } catch {
    return SEED_CUSTOMERS;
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
    const samePhone = cleanPhone && item.noHp.replace(/\D/g, '') === cleanPhone.replace(/\D/g, '');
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
    updatedList = [
      updatedRecord,
      ...currentList.filter((_, idx) => idx !== matchIdx),
    ];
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

// Komponen Gambar QRIS Visual Presisi Tinggi untuk Layar Pelanggan
function QrisVisualMatrix({ seedCode }) {
  const hash = seedCode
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
      return (
        JSON.parse(localStorage.getItem('user')) || {
          name: 'Kasir Mandalika',
          role: 'kasir',
        }
      );
    } catch {
      return { name: 'Kasir Mandalika', role: 'kasir' };
    }
  })();

  const [spareparts, setSpareparts] = useState([]);
  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
    } catch {
      return DEFAULT_CATEGORIES;
    }
  });

  // Riwayat pembeli yang pernah servis di bengkel
  const [customerHistory, setCustomerHistory] = useState(() => loadCustomerHistory());
  const [activeSuggestField, setActiveSuggestField] = useState(null);
  const [selectedHistoryBadge, setSelectedHistoryBadge] = useState(null);
  const customerBoxRef = useRef(null);

  // State Expand ke Bawah untuk Suku Cadang
  const [isPartExpanded, setIsPartExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchItem, setSearchItem] = useState('');

  // Input Jasa Servis Manual
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');

  // Data Pelanggan & Kendaraan (tanpa mekanik)
  const [pelanggan, setPelanggan] = useState('');
  const [noHp, setNoHp] = useState('');
  const [motor, setMotor] = useState('');
  const [platNomor, setPlatNomor] = useState('');

  // Keranjang Nota, Konfirmasi, Modal Scan QRIS & Pembayaran Berhasil
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [cashReceived, setCashReceived] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [qrisModalData, setQrisModalData] = useState(null);
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState(300);
  const [receiptNota, setReceiptNota] = useState(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const paymentLock = useRef(false);
  const [paymentUncertain, setPaymentUncertain] = useState(false);
  const digitalStorageKey = `mandalika_pending_payment_${user.id || user.username || 'kasir'}`;

  const [digitalPayment, setDigitalPayment] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(digitalStorageKey)) || null;
    } catch {
      return null;
    }
  });

  const [digitalMessage, setDigitalMessage] = useState('');

  const loadParts = async () => {
    try {
      const data = (await getSpareparts()) || [];
      setSpareparts(data);
      const savedCats = localStorage.getItem(CATEGORY_STORAGE_KEY);
      const baseCats = savedCats ? JSON.parse(savedCats) : DEFAULT_CATEGORIES;
      const merged = Array.from(
        new Set([...baseCats, ...data.map((d) => d.kategori).filter(Boolean)])
      );
      setCategories(merged);
    } catch (err) {
      console.error('Gagal memuat data suku cadang:', err);
    }
  };

  useEffect(() => {
    loadParts();
    window.addEventListener('spareparts-updated', loadParts);
    return () => window.removeEventListener('spareparts-updated', loadParts);
  }, []);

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
    const timer = setInterval(() => {
      setQrisSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [qrisModalData]);

  const formatCountdown = (secs) => {
    const mins = String(Math.floor(secs / 60)).padStart(2, '0');
    const remSecs = String(secs % 60).padStart(2, '0');
    return `${mins}:${remSecs}`;
  };

  // Cari riwayat pembeli sesuai field yang sedang diketik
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

    const filtered = customerHistory.filter((c) => {
      if (!keyword) return true;
      return (
        c.nama.toLowerCase().includes(keyword) ||
        c.noHp.toLowerCase().includes(keyword) ||
        c.motor.toLowerCase().includes(keyword) ||
        c.platNomor.toLowerCase().includes(keyword)
      );
    });

    return filtered.slice(0, 5);
  }, [activeSuggestField, pelanggan, noHp, motor, platNomor, customerHistory]);

  const handleSelectCustomerHistory = (record) => {
    setPelanggan(record.nama && record.nama !== 'Pelanggan Umum' ? record.nama : '');
    setNoHp(record.noHp && record.noHp !== '-' ? record.noHp : '');
    setMotor(record.motor && record.motor !== 'Motor' ? record.motor : '');
    setPlatNomor(record.platNomor && record.platNomor !== '-' ? record.platNomor : '');
    setSelectedHistoryBadge(record);
    setActiveSuggestField(null);
  };

  // Rekomendasi Market Basket Analysis otomatis berdasarkan item di nota
  const basketRecommendations = useMemo(
    () => getMarketBasketRecommendations(cart, spareparts, 3),
    [cart, spareparts]
  );

  // Tambah Jasa Servis Manual ke Nota
  const handleAddManualService = () => {
    const trimmedName = serviceName.trim();
    const numericPrice = Number(servicePrice);
    if (!trimmedName || !numericPrice || numericPrice <= 0) return;

    const customService = {
      id: `SRV-${Date.now()}`,
      type: 'servis',
      nama: trimmedName,
      harga: numericPrice,
      qty: 1,
      maxStok: 99,
    };

    setCart((prev) => [...prev, customService]);
    setServiceName('');
    setServicePrice('');
  };

  // Tambah Suku Cadang ke Nota
  const addPartToCart = (part) => {
    if (part.stokTersedia <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.id === part.id && c.type === 'part');
      if (existing) {
        if (existing.qty >= part.stokTersedia) return prev;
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
          maxStok: part.stokTersedia,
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

  // Tahap 1: Buka pop-out konfirmasi pembayaran
  const handleOpenConfirmation = (e) => {
    e.preventDefault();
    if (cart.length === 0 || paymentLock.current || paymentUncertain || digitalPayment) return;



    if (paymentMethod === 'Tunai' && (!Number.isSafeInteger(Number(cashReceived)) || Number(cashReceived) < subtotal || Number(cashReceived) <= 0)) {
      window.alert('Uang tunai tidak mencukupi atau tidak valid.');
      return;
    }

    const now = new Date();
    const randomNum = String(Math.floor(100 + Math.random() * 900));
    const notaCode = `MM-${now.getMonth() + 1}${now.getDate()}-${randomNum}`;
    const paidCash = paymentMethod === 'Tunai' ? Number(cashReceived) : subtotal;
    const changeAmount =
      paymentMethod === 'Tunai' ? Math.max(0, paidCash - subtotal) : 0;

    setPendingConfirmation({
      nota: 'Menunggu nomor nota',
      customer_name: pelanggan.trim(),
      customer_phone: noHp.trim(),
      motorcycle: motor.trim(),
      license_plate: platNomor.trim(),
      mechanic_name: mekanik,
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

  // Tahap 2: Setelah dikonfirmasi benar, proses pembayaran & munculkan notifikasi berhasil
  const handleConfirmPayment = async () => {
    if (!pendingConfirmation || paymentLock.current || paymentUncertain || digitalPayment) return;



    paymentLock.current = true;
    setIsProcessing(true);

    try {
      const confirmation = pendingConfirmation;

      const payload = {
        customer_name: confirmation.customer_name,
        customer_phone: confirmation.customer_phone,
        motorcycle: confirmation.motorcycle,
        license_plate: confirmation.license_plate,
        mechanic_name: confirmation.mechanic_name,
        payment_method: confirmation.metode === 'Tunai' ? 'cash' : confirmation.metode === 'QRIS' ? 'qris' : 'virtual_account',
        cash_received: confirmation.metode === 'Tunai' ? Number(confirmation.tunai) : null,
        items: confirmation.items.map((item) =>
          item.type === 'part'
            ? {
                item_type: 'spare_part',
                spare_part_id: Number(item.id),
                quantity: Number(item.qty),
              }
            : {
                item_type: 'manual_service',
                item_name: item.nama,
                unit_price: Number(item.harga),
                quantity: Number(item.qty),
              }
        ),
      };

      const response = await createTransaction(payload);
      const data = response.data;

      if (
        response.success &&
        confirmation.metode !== 'Tunai' &&
        data?.payment_status === 'pending' &&
        data.id &&
        data.order_id
      ) {
        const pending = {
          id: data.id,
          order_id: data.order_id,
          redirect_url: data.redirect_url || null,
          total: Number(data.total_amount),
          metode: confirmation.metode,
        };

        setDigitalPayment(pending);
        localStorage.setItem(digitalStorageKey, JSON.stringify(pending));

        setDigitalMessage(
          data.redirect_url
            ? 'Silakan lanjutkan pembayaran melalui Midtrans.'
            : 'Pembayaran belum siap. Jangan membuat transaksi baru.'
        );

        setPendingConfirmation(null);
        setCart([]);
        setPelanggan('');
        setNoHp('');
        setMotor('');
        setPlatNomor('');
        setCashReceived('');

        await loadParts();
        window.dispatchEvent(new Event('spareparts-updated'));
        return;
      }

      if (!response.success || data?.payment_status !== 'paid') {
        throw new Error('Status transaksi belum dapat dipastikan.');
      }

      setReceiptNota({
        ...confirmation,
        nota: data.invoice_number,
        subtotal: Number(data.total_amount),
        tunai: Number(data.cash_received),
        kembalian: Number(data.change_amount),
        items: data.items.map((item, index) => ({
          id: index,
          type: item.item_type === 'spare_part' ? 'part' : 'servis',
          nama: item.item_name,
          harga: Number(item.unit_price),
          qty: Number(item.quantity),
        })),
      });

      setPendingConfirmation(null);
      setShowSuccessPopup(true);

      setCart([]);
      setPelanggan('');
      setNoHp('');
      setMotor('');
      setPlatNomor('');
      setCashReceived('');

      await loadParts();
      window.dispatchEvent(new Event('spareparts-updated'));

    } catch (error) {
      const status = error.response?.status;

      if ([400, 401, 403, 404, 409].includes(status)) {
        window.alert(error.response?.data?.message || 'Transaksi ditolak.');
      } else {
        setPaymentUncertain(true);
        setPendingConfirmation(null);
        window.alert('Status transaksi belum dapat dipastikan. Periksa database atau riwayat transaksi sebelum mengulangi pembayaran.');
      }
    } finally {
      paymentLock.current = false;
      setIsProcessing(false);
    }
  };

  const handleCheckDigitalPayment = async () => {
    if (!digitalPayment || paymentLock.current) return;

    paymentLock.current = true;
    setIsProcessing(true);
    setDigitalMessage('Memeriksa status pembayaran...');

    try {
      await getPaymentStatus(digitalPayment.order_id);

      const response = await getTransactionDetail(digitalPayment.id);
      const data = response.data;

      if (!response.success || !data) {
        throw new Error('Detail transaksi tidak ditemukan.');
      }

      if (data.order_id !== digitalPayment.order_id) {
        throw new Error('Nomor pembayaran tidak sesuai.');
      }

      if (data.payment_status === 'paid') {
        setReceiptNota({
          nota: data.invoice_number,
          tanggal: new Intl.DateTimeFormat('id-ID', {
            dateStyle: 'long',
            timeStyle: 'short',
          }).format(new Date(data.paid_at || Date.now())),
          kasir: data.cashier_name || user.name || 'Kasir',
          role: 'Kasir',
          pelanggan: data.customer_name || 'Pelanggan Umum',
          kendaraan: [data.motorcycle, data.license_plate]
            .filter(Boolean).join(' · ') || '-',
          mekanik: data.mechanic_name || '-',
          metode: data.payment_method === 'qris'
            ? 'QRIS'
            : 'Virtual Account',
          subtotal: Number(data.total_amount),
          tunai: 0,
          kembalian: 0,
          items: data.items.map((item, index) => ({
            id: index,
            type: item.item_type === 'spare_part' ? 'part' : 'servis',
            nama: item.item_name,
            harga: Number(item.unit_price),
            qty: Number(item.quantity),
          })),
        });

        localStorage.removeItem(digitalStorageKey);
        setDigitalPayment(null);
        setDigitalMessage('');
        setShowSuccessPopup(true);

        await loadParts();
        window.dispatchEvent(new Event('spareparts-updated'));

      } else if (['failed', 'cancelled'].includes(data.payment_status)) {
        localStorage.removeItem(digitalStorageKey);
        setDigitalPayment(null);
        setDigitalMessage('');

        await loadParts();
        window.dispatchEvent(new Event('spareparts-updated'));

        window.alert('Pembayaran gagal atau dibatalkan. Silakan buat transaksi baru.');

      } else {
        setDigitalMessage('Pembayaran masih menunggu. Selesaikan pembayaran lalu cek status kembali.');
      }

    } catch (error) {
      setDigitalMessage('Status belum dapat diverifikasi. Coba cek kembali dan jangan membuat pembayaran baru.');
    } finally {
      paymentLock.current = false;
      setIsProcessing(false);
    }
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
    const matchCategory =
      selectedCategory === 'Semua' || part.kategori === selectedCategory;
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
                <span className="text-xs font-extrabold text-[#260000] truncate">
                  {rec.nama}
                </span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* KOLOM KIRI: DATA KENDARAAN + JASA MANUAL + EXPAND SUKU CADANG */}
        <div className="lg:col-span-7 space-y-4">
          {/* Kartu Data Pelanggan & Kendaraan dengan Riwayat Otomatis */}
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
                  placeholder="Contoh: Pak Rahman"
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

          {/* Kartu Input Jasa Servis Manual (Diisi Kasir) */}
          <div className="bg-white rounded-xl border border-[#260000]/12 shadow-2xs overflow-hidden transition-all duration-200">
            <div className="px-5 py-3.5 border-b border-[#260000]/10 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                <Wrench size={15} />
              </div>
              <div>
                <h3 className="font-bold text-[#260000] text-sm">
                  Input Biaya Jasa Servis
                </h3>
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

          {/* Kartu Suku Cadang Gudang (EXPAND KE BAWAH) */}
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

        {/* KOLOM KANAN: RINCIAN NOTA, REKOMENDASI MARKET BASKET & PEMBAYARAN */}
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

            {/* PANEL REKOMENDASI MARKET BASKET ANALYSIS */}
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

            {/* Pilihan Metode Pembayaran */}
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

            {/* Total & Tombol Proses */}
            <div className="pt-3.5 border-t border-[#260000]/10 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#260000]/65">Total Tagihan</span>
                <span className="text-2xl font-extrabold text-[#8C0000] tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={cart.length === 0 || isProcessing || paymentUncertain || !!digitalPayment}
                className="w-full h-11 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.99] disabled:opacity-45 text-[#260000] font-extrabold text-xs sm:text-sm shadow-2xs transition-all duration-150 cursor-pointer outline-none"
              >
                Proses &amp; Cetak Nota Pembayaran
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* POP-OUT KONFIRMASI PEMBAYARAN */}
      {pendingConfirmation && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#260000]/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="konfirmasi-pembayaran-title"
        >
          <div className="animate-modal-panel bg-white w-full max-w-md rounded-xl border border-[#260000]/15 shadow-xl overflow-hidden">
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
                disabled={isProcessing} onClick={() => { if (!paymentLock.current) setPendingConfirmation(null); }}
                aria-label="Tutup konfirmasi pembayaran"
                className="p-1 rounded-md bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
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
                  disabled={isProcessing} onClick={() => { if (!paymentLock.current) setPendingConfirmation(null); }}
                  className="flex-1 h-9 rounded-lg bg-[#F4F5F7] hover:bg-[#260000]/10 active:scale-[0.98] text-[#260000] font-bold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={isProcessing || paymentUncertain || !!digitalPayment} onClick={handleConfirmPayment}
                  className="flex-1 h-9 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] text-[#260000] font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  {isProcessing ? 'Memproses...' : pendingConfirmation.metode === 'QRIS'
                    ? 'Tampilkan Kode QRIS'
                    : 'Ya, Konfirmasi Pembayaran'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAMPILAN SCAN QRIS UNTUK PELANGGAN (SELARAS BRANDING MANDALIKA MOTOR) */}
      {digitalPayment && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#260000]/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-qris-title"
        >
          <div className="animate-modal-panel bg-white w-full max-w-md rounded-xl border border-[#8C0000]/25 shadow-xl overflow-hidden">
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#4A0000]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
                  <QrCode size={19} />
                </div>
                <div>
                  <h3 id="scan-qris-title" className="font-extrabold text-sm leading-tight">
                    Pembayaran Digital
                  </h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    Selesaikan pembayaran melalui Midtrans
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCheckDigitalPayment()}
                aria-label="Periksa status pembayaran"
                className="p-1 rounded-md bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="text-center space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FFE100] text-[#260000] text-[10px] font-extrabold tracking-wide">
                  <ShieldCheck size={12} className="text-[#8C0000]" />
                  <span>QRIS STANDAR PEMBAYARAN NASIONAL</span>
                </span>
                <h4 className="text-sm font-black text-[#260000] pt-1">
                  MANDALIKA MOTOR BENGKEL
                </h4>
                <p className="text-[11px] text-[#260000]/60 font-semibold">
                  NMID: ID1026048921740 · Nota {qrisModalData.nota}
                </p>
              </div>

              <div className="bg-[#F4F5F7] border border-[#8C0000]/20 rounded-xl p-4 flex flex-col items-center justify-center">
                <div className="bg-white p-3 rounded-lg border-2 border-[#8C0000]/25">
                  {digitalPayment.redirect_url ? (
    <a
      href={digitalPayment.redirect_url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex px-5 py-3 rounded-lg bg-[#8C0000] text-white font-bold text-xs"
    >
      Buka Pembayaran Midtrans
    </a>
  ) : (
    <p className="text-xs text-[#8C0000]">
      Link pembayaran belum tersedia.
    </p>
  )}
                </div>

                <div className="mt-3 text-center">
                  <p className="text-[10px] font-extrabold text-[#260000]/65 uppercase">
                    Total Pembayaran
                  </p>
                  <p className="text-2xl font-extrabold text-[#8C0000] tabular-nums mt-0.5">
                    {formatRupiah(digitalPayment.total)}
                  </p>
                  <p className="text-[11px] text-[#260000]/70 mt-0.5">
                    Pelanggan:{' '}
                    <span className="font-bold text-[#260000]">{digitalPayment.metode}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#FFE100]/25 border border-[#8C0000]/25 text-xs">
                <div className="flex items-center gap-2 text-[#260000] font-bold">
                  <Clock size={14} className="text-[#8C0000]" />
                  <span>Menunggu pembayaran</span>
                </div>
                <span className="px-2.5 py-0.5 rounded bg-[#260000] text-[#FFE100] font-extrabold text-xs tabular-nums">
                  Menunggu
                </span>
              </div>

              <p className="text-center text-[10px] text-[#260000]/60 leading-relaxed">
                {digitalMessage || "Status pembayaran diverifikasi melalui Midtrans."}
              </p>

              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleCheckDigitalPayment()}
                  className="flex-1 h-9 rounded-lg bg-[#F4F5F7] hover:bg-[#260000]/10 active:scale-[0.98] text-[#260000] font-bold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  Periksa Status
                </button>
                <button
                  type="button"
                  disabled={isProcessing} onClick={handleCheckDigitalPayment}
                  className="flex-2 h-9 px-3 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] active:scale-[0.98] text-[#260000] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all duration-150 cursor-pointer outline-none"
                >
                  <CheckCircle2 size={14} />
                  <span>{isProcessing ? 'Memeriksa...' : 'Cek Pembayaran'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POP-OUT NOTIFIKASI PEMBAYARAN BERHASIL & STRUK */}
      {showSuccessPopup && receiptNota && (
        <div
          className="print-reset-wrapper animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#260000]/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pembayaran-berhasil-title"
        >
          <div id="mandalika-print-sheet" className="animate-modal-panel bg-white w-full max-w-md rounded-xl border border-[#260000]/15 shadow-xl overflow-hidden">
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={22} className="text-[#FFE100] shrink-0" />
                <div>
                  <h3 id="pembayaran-berhasil-title" className="font-extrabold text-sm">
                    Pembayaran Berhasil
                  </h3>
                  <p className="text-[11px] text-[#FFE100] font-semibold">
                    No. Nota: {receiptNota.nota} · Diproses oleh {receiptNota.role} ({receiptNota.kasir})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSuccessModal}
                aria-label="Tutup notifikasi pembayaran berhasil"
                className="screen-only-single-page p-1 rounded-md bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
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

              <div className="divide-y divide-[#260000]/10 max-h-40 overflow-y-auto print:max-h-none print:overflow-visible">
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

              <div className="screen-only-single-page pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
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