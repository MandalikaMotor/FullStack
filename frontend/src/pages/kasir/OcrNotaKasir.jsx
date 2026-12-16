import { useState, useRef, useEffect } from 'react';
import { getTransactions } from '../../services/transactionService';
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
  AlertCircle,
  Save,
  Eye,
} from 'lucide-react';
import { formatRupiah } from '../../utils/formatRupiah';
import CustomSelect from '../../components/CustomSelect';
import { scanNota, importOcrTransaction } from '../../services/ocrService';



const PAYMENT_OPTIONS = ['Tunai', 'QRIS', 'VA BCA', 'VA Mandiri'];

// Parser teks mentah hasil OCR menjadi struktur data nota bengkel
function normalizeDate(value) {
  const date = String(value || '').trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;

  const match = date.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/);

  if (!match) return '';

  const year = match[3].length === 2
    ? '20' + match[3]
    : match[3];

  return year + '-' +
    match[2].padStart(2, '0') + '-' +
    match[1].padStart(2, '0');
}

export default function OcrNotaKasir() {
  const user = (() => {
    try {
      return (
        JSON.parse(localStorage.getItem('user')) || {
          name: 'Kasir',
          role: 'kasir',
        }
      );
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
  const [ocrError, setOcrError] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  // Form Hasil Ekstraksi OCR yang Bisa Diedit Kasir
  const [notaAsli, setNotaAsli] = useState('');
  const [tanggalNota, setTanggalNota] = useState(new Date().toISOString().split('T')[0]);
  const [pelanggan, setPelanggan] = useState('');
  const [motor, setMotor] = useState('');
  const [platNomor, setPlatNomor] = useState('');
  const [mekanik, setMekanik] = useState('');
  const [metode, setMetode] = useState('Tunai');
  const [items, setItems] = useState([]);

  // Tambah item manual jika ada baris nota yang terlewat
  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState('servis');
  const [newItemPrice, setNewItemPrice] = useState('');

  // Riwayat hasil simpan OCR sesi ini
  const [savedOcrRecords, setSavedOcrRecords] = useState([]);

  useEffect(() => {
    let active = true;

    const loadOcrHistory = async () => {
      try {
        const response = await getTransactions();

        if (!response.success || !Array.isArray(response.data)) {
          throw new Error('Gagal mengambil riwayat OCR');
        }

        const records = response.data
          .filter(trx => trx.source === 'ocr')
          .sort((a, b) => Number(b.id) - Number(a.id))
          .map(trx => ({
            id: trx.id,
            nota: trx.original_invoice_number || trx.invoice_number,
            tanggal: String(trx.original_invoice_date || '').slice(0, 10),
            pelanggan: trx.customer_name || 'Pelanggan Umum',
            kendaraan: [trx.motorcycle, trx.license_plate]
              .filter(Boolean).join(' - '),
            metode: ({
              cash: 'Tunai',
              qris: 'QRIS',
              virtual_account: 'VA'
            })[trx.payment_method] || '-',
            total: Number(trx.total_amount),
            sumber: 'OCR Foto Nota',
          }));

        if (active) {
          setSavedOcrRecords(records);
        }
      } catch (error) {
        if (active) {
          setErrorMessage('Gagal memuat riwayat OCR: ' + error.message);
        }
      }
    };

    loadOcrHistory();

    return () => {
      active = false;
    };
  }, []);

  const [saveBanner, setSaveBanner] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const operationLock = useRef(false);

  const handleFileChange = (file) => {
    if (operationLock.current) return;
    if (!file || !file.type.startsWith('image/')) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 5 * 1024 * 1024) {
      setErrorMessage('Gunakan foto JPG, PNG, atau WEBP maksimal 5 MB.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setErrorMessage('');
    setItems([]);
    setRawOcrText('');
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setScanDone(false);
    setOcrError('');
    setSaveBanner(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileChange(file);
  };

  const runOcrExtraction = async () => {
    if (!selectedFile || operationLock.current) return;

    operationLock.current = true;
    setIsScanning(true);
    setScanDone(false);
    setScanProgress(15);
    setOcrError('');
    setSaveBanner(null);
    setErrorMessage('');
    setItems([]);

    const progressTimer = setInterval(() => {
      setScanProgress((prev) => (prev < 88 ? prev + 12 : prev));
    }, 220);

    try {
      const result = await scanNota(selectedFile);

      if (!result.success || !result.data) {
        throw new Error(result.message || 'OCR gagal membaca nota');
      }

      const data = result.data;

      setNotaAsli(String(data.nomor_nota ?? ''));
      setTanggalNota(normalizeDate(data.tanggal));
      const penerima = String(data.kepada ?? '').trim();
      const isCash = /^(cash|tunai)$/i.test(penerima);
      setPelanggan(isCash ? '' : penerima);
      setMotor('');
      setPlatNomor('');
      setMekanik('');
      setMetode(isCash ? 'Tunai' : '');

      setItems((data.items || []).map((item, index) => {
        const nama = String(
          item.nama ?? item.nama_barang ??
          item.deskripsi ?? item.nama_item ?? ''
        );

        const qty = Number(
          item.banyaknya ?? item.qty ?? item.kuantitas ?? 0
        );

        const harga = Number(
          item.harga_satuan ?? item.harga ?? NaN
        );

        return {
          id: 'OCR-' + Date.now() + '-' + index,
          type: /servis|service|jasa|setel|tune/i.test(nama)
            ? 'servis'
            : 'part',
          nama,
          qty: Number.isFinite(qty) ? qty : 0,
          harga: Number.isFinite(harga) ? harga : '',
        };
      }));

      setRawOcrText(JSON.stringify(data, null, 2));
      setScanProgress(100);
      setScanDone(true);

      setErrorMessage(
        'Periksa nomor nota, tanggal, jenis item, jumlah, harga, metode pembayaran, dan total sesuai foto asli sebelum menyimpan.'
      );

    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
        error.message ||
        'Gagal membaca foto nota'
      );

      setScanProgress(0);
    } finally {
      clearInterval(progressTimer);
      operationLock.current = false;
      setIsScanning(false);
    }
  };

  const handleUpdateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              [field]: field === 'qty' || field === 'harga' ? Math.max(0, Number(value) || 0) : value,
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

    if (operationLock.current || !scanDone || !items.length) return;

    if (!notaAsli.trim() || !tanggalNota || !metode) {
      setErrorMessage('Lengkapi nomor nota, tanggal, dan metode pembayaran.');
      return;
    }

    if (items.some(item =>
      !item.nama.trim() ||
      !Number.isInteger(item.qty) ||
      item.qty <= 0 ||
      item.harga === '' || !Number.isInteger(item.harga) ||
      item.harga < 0
    ) || totalNominal <= 0) {
      setErrorMessage('Periksa kembali nama, jumlah, harga, dan total item.');
      return;
    }


    operationLock.current = true;
    setIsSaving(true);
    setErrorMessage('');
    setSaveBanner(null);

    const payload = {
      nota: notaAsli.trim(),
      tanggal: tanggalNota,
      pelanggan: pelanggan.trim(),
      kendaraan: [motor.trim(), platNomor.trim().toUpperCase()]
        .filter(Boolean).join(' - '),
      mekanik,
      metode,
      items: items.map(item => ({
        type: item.type,
        nama: item.nama.trim(),
        qty: item.qty,
        harga: item.harga,
      })),
      total: totalNominal,
    };

    try {
      const result = await importOcrTransaction(payload);

      if (!result.success) {
        throw new Error(result.message || 'Gagal menyimpan nota');
      }

      const newRecord = {
        ...payload,
        id: result.data?.id ?? payload.nota,
        sumber: 'OCR Foto Nota',
        diinputOleh: user.name || 'Kasir',
      };

      setSavedOcrRecords(prev => [newRecord, ...prev]);
      setSaveBanner(newRecord);
      setScanDone(false);
      setItems([]);

      window.dispatchEvent(new Event('transactions-updated'));

    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
        error.message ||
        'Gagal menyimpan transaksi'
      );
    } finally {
      operationLock.current = false;
      setIsSaving(false);
    }
  };

  const handleResetAll = () => {
    if (operationLock.current) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setErrorMessage('');
    setSelectedFile(null);
    setPreviewUrl('');
    setScanDone(false);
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
      {/* Header Judul */}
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


      {/* Notifikasi Berhasil Disimpan */}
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

      {/* Notifikasi Error OCR */}
      {ocrError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm font-bold text-red-800">{ocrError}</p>
          </div>
          <button
            type="button"
            onClick={() => setOcrError('')}
            className="px-3 py-1 rounded-full bg-white border border-red-200 text-red-700 text-xs font-bold cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Grid 2 Kolom: Kiri Upload & Preview Foto Nota, Kanan Form Verifikasi Hasil OCR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI (5 Kolom): UPLOAD & PREVIEW FOTO NOTA */}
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

        {/* KOLOM KANAN (7 Kolom): HASIL EKSTRAKSI & KONFIRMASI TRANSAKSI */}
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
                {errorMessage || 'Periksa kembali data hasil scan sebelum ditambahkan ke riwayat transaksi'}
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
              {/* Identitas Nota Sebelumnya */}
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
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Tipe Motor
                  </label>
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
                  <CustomSelect
                    value={metode}
                    onChange={setMetode}
                    options={PAYMENT_OPTIONS}
                  />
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

              {/* Daftar Item Terbaca dari Nota */}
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

                {/* Tambah Baris Manual jika ada yang terlewat */}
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

              {/* Total & Tombol Simpan Transaksi */}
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
                  disabled={items.length === 0 || isSaving || isScanning || !scanDone}
                  className="px-6 py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] active:scale-[0.99] disabled:opacity-45 text-[#260000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Save size={16} />
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan ke Transaksi Kasir'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Riwayat Nota yang Berhasil Ditambahkan via OCR */}
      {savedOcrRecords.length > 0 && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">
                Riwayat Input Nota via OCR
              </h3>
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