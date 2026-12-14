import { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { getSpareparts } from '../../services/sparepartService';
import { createTransaction, getTransactionDetail, getPaymentStatus } from '../../services/transactionService';
import { formatRupiah } from '../../utils/formatRupiah';
import CustomSelect from '../../components/CustomSelect';

const CATEGORY_STORAGE_KEY = 'mandalika_sparepart_categories_v1';
const DEFAULT_CATEGORIES = ['Mesin', 'Rem', 'Kelistrikan', 'Oli & Cairan', 'Ban & Roda'];

const MEKANIK_OPTIONS = [
  'Dedi (Mekanik Senior)',
  'Rafi (Mekanik Umum)',
  'Budi (Spesialis Kelistrikan)',
];

const PAYMENT_METHODS = [
  { id: 'QRIS', label: 'QRIS', icon: QrCode },
  { id: 'Tunai', label: 'Tunai', icon: Banknote },
  { id: 'VA BCA', label: 'Virtual Account', icon: Building2 },
];

export default function TransaksiKasir() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || {
        name: 'Bocil Kematian',
        role: 'kasir',
      };
    } catch {
      return { name: 'Bocil Kematian', role: 'kasir' };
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

  // State Modal Pop-Out Pilih Suku Cadang
  const [isPartModalOpen, setIsPartModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchItem, setSearchItem] = useState('');

  // Input Jasa Servis Manual (Tidak ada harga baku)
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');

  // Data Pelanggan & Kendaraan
  const [pelanggan, setPelanggan] = useState('');
  const [noHp, setNoHp] = useState('');
  const [motor, setMotor] = useState('');
  const [platNomor, setPlatNomor] = useState('');
  const [mekanik, setMekanik] = useState(MEKANIK_OPTIONS[0]);

  // Keranjang Nota, Konfirmasi & Pembayaran Berhasil
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('QRIS');
  const [cashReceived, setCashReceived] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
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

  // Tambah Suku Cadang dari Pop-Out ke Nota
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
      kendaraan: `${motor.trim() || 'Motor'} ${platNomor ? `· ${platNomor.toUpperCase()}` : ''}`,
      mekanik,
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Pembayaran Kasir</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Input jasa servis manual, pilih suku cadang, dan selesaikan pembayaran pelanggan
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI (LEBIH LEBAR): DATA KENDARAAN + JASA MANUAL + TOMBOL POP-OUT SUKU CADANG */}
        <div className="lg:col-span-7 space-y-5">
          {/* Kartu Data Pelanggan & Kendaraan */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4 transition-all duration-200">
            <h3 className="font-extrabold text-[#260000] text-base">
              Data Pelanggan & Kendaraan
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  value={pelanggan}
                  onChange={(e) => setPelanggan(e.target.value)}
                  placeholder="Contoh: Pak Rahman"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nomor WhatsApp / HP
                </label>
                <input
                  type="text"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Tipe Motor
                </label>
                <input
                  type="text"
                  value={motor}
                  onChange={(e) => setMotor(e.target.value)}
                  placeholder="Contoh: Honda Vario 125"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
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
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] uppercase outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Mekanik Bertugas
                </label>
                <CustomSelect
                  value={mekanik}
                  onChange={setMekanik}
                  options={MEKANIK_OPTIONS}
                />
              </div>
            </div>
          </div>

          {/* Kartu Input Jasa Servis Manual (Diisi Kasir) */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4 transition-all duration-200">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                <Wrench size={15} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">
                  Input Biaya Jasa Servis
                </h3>
                <p className="text-xs text-gray-400">
                  Isi manual nama pekerjaan servis dan tarif jasa sesuai kesepakatan
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className="block text-xs font-bold text-gray-700 mb-1">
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
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-bold text-gray-700 mb-1">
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
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddManualService}
                  disabled={!serviceName.trim() || Number(servicePrice) <= 0}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.98] disabled:opacity-45 text-[#260000] font-extrabold text-xs inline-flex items-center justify-center gap-1 transition-all duration-150 cursor-pointer outline-none"
                >
                  <Plus size={15} strokeWidth={2.5} />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
          </div>

          {/* Kartu Pemicu Pop-Out Suku Cadang */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0">
                <Box size={19} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#260000] text-base">Suku Cadang Gudang</h3>
                <p className="text-xs text-gray-500">
                  Buka katalog pop-out untuk mencari dan memilih suku cadang lebih leluasa
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsPartModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.98] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition-all duration-150 cursor-pointer shrink-0 outline-none"
            >
              <Box size={16} />
              <span>Pilih Suku Cadang</span>
            </button>
          </div>
        </div>

        {/* KOLOM KANAN (LEBIH RAMPING & LEBIH PANJANG): RINCIAN NOTA & PEMBAYARAN */}
        <form
          onSubmit={handleOpenConfirmation}
          className="lg:col-span-5 bg-white p-5 rounded-3xl shadow-sm space-y-4 transition-all duration-200"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">Rincian Nota Kasir</h3>
              <p className="text-[11px] text-gray-400">Jasa servis & suku cadang terpilih</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FBF8F8] text-[#8C0000] text-xs font-extrabold transition-all duration-200">
              {cart.reduce((s, i) => s + i.qty, 0)} Item
            </span>
          </div>

          {cart.length === 0 ? (
            <div className="py-24 px-5 rounded-2xl bg-[#FBF8F8] text-center text-xs text-gray-400 font-semibold transition-all duration-200">
              Belum ada item di nota. Input jasa servis manual atau klik{' '}
              <span className="text-[#260000] font-bold">Pilih Suku Cadang</span>.
            </div>
          ) : (
            <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="px-3.5 py-2.5 rounded-2xl bg-[#FBF8F8] flex items-center justify-between gap-2 transition-all duration-200"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase text-[#8C0000]">
                      {item.type === 'servis' ? 'Jasa Servis' : 'Suku Cadang'}
                    </span>
                    <p className="font-bold text-xs sm:text-sm text-[#260000] truncate">
                      {item.nama}
                    </p>
                    <p className="text-xs font-extrabold text-[#8C0000]">
                      {formatRupiah(item.harga * item.qty)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.type === 'part' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.type, -1)}
                          className="w-7 h-7 rounded-full bg-white text-[#260000] font-black text-xs hover:bg-gray-200 active:scale-95 transition-all duration-150 cursor-pointer outline-none"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.type, 1)}
                          className="w-7 h-7 rounded-full bg-[#FFE100] text-[#260000] font-black text-xs hover:bg-[#f5d800] active:scale-95 transition-all duration-150 cursor-pointer outline-none"
                        >
                          +
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, item.type, -item.qty)}
                      title="Hapus dari nota"
                      className="w-7 h-7 rounded-full bg-red-50 text-red-600 hover:bg-red-600 hover:text-white active:scale-95 inline-flex items-center justify-center ml-0.5 transition-all duration-150 cursor-pointer outline-none"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pilihan Metode Pembayaran */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-700">Metode Pembayaran</label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const Icon = pm.icon;
                const selected = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`p-2.5 rounded-2xl text-left active:scale-[0.98] transition-all duration-150 cursor-pointer outline-none ${
                      selected
                        ? 'bg-[#8C0000] text-white shadow-xs'
                        : 'bg-[#FBF8F8] text-[#260000] hover:bg-gray-100'
                    }`}
                  >
                    <Icon
                      size={16}
                      className={selected ? 'text-[#FFE100]' : 'text-[#8C0000]'}
                    />
                    <p className="font-extrabold text-xs mt-1 truncate">{pm.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {paymentMethod === 'Tunai' && (
            <div className="p-3.5 rounded-2xl bg-[#FBF8F8] space-y-2 transition-all duration-200">
              <label className="block text-xs font-bold text-gray-700">
                Uang Tunai Diterima (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(subtotal || 100000)}
                className="w-full px-3.5 py-2 text-sm bg-white rounded-xl font-extrabold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
              />
              <div className="flex justify-between text-xs font-bold pt-1">
                <span className="text-gray-500">Kembalian</span>
                <span className="text-green-700 font-black">{formatRupiah(kembalian)}</span>
              </div>
            </div>
          )}

          {/* Total & Tombol Proses */}
          <div className="pt-3 border-t border-gray-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-500">Total Tagihan</span>
              <span className="text-xl sm:text-2xl font-black text-[#8C0000]">
                {formatRupiah(subtotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || isProcessing || paymentUncertain || !!digitalPayment}
              className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.99] disabled:opacity-45 text-[#260000] font-extrabold text-xs sm:text-sm shadow-sm transition-all duration-150 cursor-pointer outline-none"
            >
              Proses & Cetak Nota Pembayaran
            </button>
          </div>
        </form>
      </div>

      {/* POP-OUT MODAL PILIH SUKU CADANG (LEBIH LELUASA UNTUK KASIR) */}
      {isPartModalOpen && (
        <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="animate-modal-panel bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            {/* Header Pop-Out */}
            <div className="bg-[#8C0000] text-white px-6 py-4 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-extrabold text-base sm:text-lg">Pilih Suku Cadang</h3>
                <p className="text-xs text-[#FFE100] font-semibold">
                  Klik tombol + untuk menambahkan suku cadang ke nota kasir
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPartModalOpen(false)}
                className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] active:scale-95 transition-all duration-150 cursor-pointer outline-none"
              >
                <X size={18} />
              </button>
            </div>

            {/* Pencarian & Filter Kategori */}
            <div className="p-5 sm:px-6 border-b border-gray-100 space-y-3.5 shrink-0">
              <div className="relative w-full">
                <Search size={16} className="absolute left-4 top-3 text-gray-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchItem}
                  onChange={(e) => setSearchItem(e.target.value)}
                  placeholder="Cari nama suku cadang atau kategori..."
                  className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-full font-semibold text-[#260000] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filterPills.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold active:scale-95 transition-all duration-150 cursor-pointer outline-none ${
                      selectedCategory === cat
                        ? 'bg-[#260000] text-white'
                        : 'bg-[#FBF8F8] text-[#260000] hover:bg-gray-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Daftar Grid Suku Cadang */}
            <div className="p-5 sm:px-6 overflow-y-auto flex-1">
              {filteredParts.length === 0 ? (
                <div className="py-14 text-center text-xs sm:text-sm text-gray-400 font-semibold">
                  Tidak ada suku cadang yang sesuai dengan pencarian atau kategori.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {filteredParts.map((part) => {
                    const inCartQty = getQtyInCart(part.id);
                    const habis = part.stokTersedia <= 0 || inCartQty >= part.stokTersedia;

                    return (
                      <div
                        key={part.id}
                        className={`p-4 rounded-2xl flex items-center justify-between gap-3 transition-all duration-150 ${
                          habis ? 'bg-gray-100 opacity-60' : 'bg-[#FBF8F8] hover:bg-[#FFF8D6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-[#8C0000] block truncate">
                            {part.kategori}
                          </span>
                          <p className="font-extrabold text-xs sm:text-sm text-[#260000] truncate mt-0.5">
                            {part.nama}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            Stok:{' '}
                            <span
                              className={`font-bold ${
                                part.stokTersedia < part.minStok ? 'text-red-600' : 'text-gray-700'
                              }`}
                            >
                              {part.stokTersedia} pcs
                            </span>
                            {inCartQty > 0 && (
                              <span className="ml-1.5 text-[#8C0000] font-extrabold">
                                · Di nota: {inCartQty}
                              </span>
                            )}
                          </p>
                          <p className="text-xs font-extrabold text-[#8C0000] mt-1">
                            {formatRupiah(part.harga)}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={habis}
                          onClick={() => addPartToCart(part)}
                          title={habis ? 'Stok habis atau maksimal di nota' : 'Tambah ke nota'}
                          className="w-9 h-9 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-90 disabled:bg-gray-300 text-[#260000] flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer outline-none"
                        >
                          <Plus size={17} strokeWidth={2.5} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Pop-Out */}
            <div className="px-6 py-3.5 bg-[#FBF8F8] flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs font-bold text-[#260000]">
                Total di nota: {cart.reduce((s, i) => s + i.qty, 0)} item ({formatRupiah(subtotal)})
              </span>
              <button
                type="button"
                onClick={() => setIsPartModalOpen(false)}
                className="px-5 py-2 rounded-full bg-[#260000] hover:bg-black active:scale-[0.98] text-white font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
              >
                Selesai Memilih
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-OUT KONFIRMASI PEMBAYARAN */}
      {pendingConfirmation && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="konfirmasi-pembayaran-title"
        >
          <div className="animate-modal-panel bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-[#260000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle size={22} className="text-[#FFE100] shrink-0" />
                <div>
                  <h3 id="konfirmasi-pembayaran-title" className="font-extrabold text-base">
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
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="bg-[#FBF8F8] p-3.5 rounded-2xl space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-gray-500">Pelanggan</span>
                  <span className="font-bold text-[#260000]">{pendingConfirmation.pelanggan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Kendaraan</span>
                  <span className="font-bold text-[#260000]">{pendingConfirmation.kendaraan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Metode Bayar</span>
                  <span className="font-extrabold text-[#8C0000]">{pendingConfirmation.metode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Diproses Oleh</span>
                  <span className="font-bold text-[#260000]">
                    {pendingConfirmation.role} ({pendingConfirmation.kasir})
                  </span>
                </div>
              </div>

              <div className="divide-y divide-gray-100 max-h-36 overflow-y-auto">
                {pendingConfirmation.items.map((it) => (
                  <div key={`${it.type}-${it.id}`} className="py-1.5 flex justify-between">
                    <span>
                      {it.nama} <span className="text-gray-400">x{it.qty}</span>
                    </span>
                    <span className="font-bold">{formatRupiah(it.harga * it.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 space-y-1">
                <div className="flex justify-between text-sm font-black text-[#8C0000]">
                  <span>Total Tagihan</span>
                  <span>{formatRupiah(pendingConfirmation.subtotal)}</span>
                </div>
                {pendingConfirmation.metode === 'Tunai' && (
                  <>
                    <div className="flex justify-between text-xs text-gray-600 font-semibold">
                      <span>Uang Tunai Diterima</span>
                      <span>{formatRupiah(pendingConfirmation.tunai)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-bold text-emerald-700">
                      <span>Kembalian</span>
                      <span>{formatRupiah(pendingConfirmation.kembalian)}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  disabled={isProcessing} onClick={() => { if (!paymentLock.current) setPendingConfirmation(null); }}
                  className="flex-1 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 active:scale-[0.98] text-[#260000] font-bold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={isProcessing || paymentUncertain} onClick={handleConfirmPayment}
                  className="flex-1 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.98] text-[#260000] font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
                >
                  {isProcessing ? 'Memproses...' : 'Ya, Konfirmasi Pembayaran'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POP-OUT NOTIFIKASI PEMBAYARAN BERHASIL & STRUK */}
      {showSuccessPopup && receiptNota && (
        <div
          className="print-reset-wrapper animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pembayaran-berhasil-title"
        >
          <div id="mandalika-print-sheet" className="animate-modal-panel bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={24} className="text-[#FFE100] shrink-0" />
                <div>
                  <h3 id="pembayaran-berhasil-title" className="font-extrabold text-base">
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
                className="screen-only-single-page p-1.5 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all duration-150 cursor-pointer outline-none shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                <span>Status Pembayaran</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE100] text-[#260000] text-[11px] font-black">
                  LUNAS · {receiptNota.metode}
                </span>
              </div>

              <div className="bg-[#FBF8F8] p-3.5 rounded-2xl space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-gray-500">Pelanggan</span>
                  <span className="font-bold text-[#260000]">{receiptNota.pelanggan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Kendaraan</span>
                  <span className="font-bold text-[#260000]">{receiptNota.kendaraan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Mekanik</span>
                  <span className="font-bold text-[#260000]">{receiptNota.mekanik}</span>
                </div>
              </div>

              <div className="divide-y divide-gray-100 max-h-40 overflow-y-auto print:max-h-none print:overflow-visible">
                {receiptNota.items.map((it) => (
                  <div key={`${it.type}-${it.id}`} className="py-2 flex justify-between">
                    <span>
                      {it.nama} <span className="text-gray-400">x{it.qty}</span>
                    </span>
                    <span className="font-bold">{formatRupiah(it.harga * it.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 space-y-1">
                <div className="flex justify-between text-sm font-black text-[#8C0000]">
                  <span>Total Lunas</span>
                  <span>{formatRupiah(receiptNota.subtotal)}</span>
                </div>
                {receiptNota.metode === 'Tunai' && (
                  <div className="flex justify-between text-xs font-bold text-emerald-700">
                    <span>Kembalian</span>
                    <span>{formatRupiah(receiptNota.kembalian)}</span>
                  </div>
                )}
              </div>

              <div className="screen-only-single-page pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 rounded-full bg-[#260000] hover:bg-black active:scale-[0.98] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer outline-none"
                >
                  <Printer size={15} />
                  <span>Cetak Struk</span>
                </button>
                <button
                  type="button"
                  onClick={closeSuccessModal}
                  className="flex-1 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.98] text-[#260000] font-extrabold text-xs transition-all duration-150 cursor-pointer outline-none"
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