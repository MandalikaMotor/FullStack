import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  Building2,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function PaymentProcessModal({
  isOpen,
  onClose,
  onSuccess, // callback saat pembayaran selesai (misal: simpan transaksi / tutup)
  method = 'QRIS', // 'QRIS' | 'Virtual Account'
  amount = 0,
  invoiceNo = 'INV-001',
  bankName = 'BCA Virtual Account',
}) {
  const [step, setStep] = useState('processing'); // 'processing' | 'verifying' | 'success'

  useEffect(() => {
    if (!isOpen) {
      setStep('processing');
      return;
    }

    // Tahap 1: Memproses koneksi ke payment gateway
    setStep('processing');

    // Tahap 2: Verifikasi pembayaran setelah 1.2 detik
    const timerVerify = setTimeout(() => {
      setStep('verifying');
    }, 1200);

    // Tahap 3: Menampilkan berhasil setelah 2.6 detik
    const timerSuccess = setTimeout(() => {
      setStep('success');
      if (onSuccess) onSuccess();
    }, 2600);

    return () => {
      clearTimeout(timerVerify);
      clearTimeout(timerSuccess);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isQRIS = method.toUpperCase() === 'QRIS';
  const formattedAmount = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#260000]/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 text-center">
        {/* Tombol tutup hanya muncul setelah berhasil */}
        {step === 'success' && (
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {/* Badge Metode */}
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#8C0000]/10 px-3 py-1 text-xs font-semibold text-[#8C0000]">
          {isQRIS ? (
            <QrCode className="h-3.5 w-3.5" />
          ) : (
            <Building2 className="h-3.5 w-3.5" />
          )}
          <span>{isQRIS ? 'Pembayaran QRIS' : bankName}</span>
        </div>

        {/* Status Proses / Verifikasi */}
        {(step === 'processing' || step === 'verifying') && (
          <div className="py-4">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#8C0000]/10">
              <Loader2 className="h-9 w-9 animate-spin text-[#8C0000]" />
            </div>

            <h3 className="text-lg font-bold text-gray-900">
              {step === 'processing'
                ? 'Memproses Pembayaran...'
                : 'Memverifikasi Transaksi...'}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {step === 'processing'
                ? `Menghubungkan ke layanan ${isQRIS ? 'QRIS' : 'Virtual Account'}`
                : 'Mengecek status pelunasan dari Payment Gateway'}
            </p>

            {/* Progress Bar */}
            <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className={`h-full rounded-full bg-[#8C0000] transition-all duration-700 ${
                  step === 'processing' ? 'w-1/2' : 'w-5/6'
                }`}
              />
            </div>

            {/* Detail Singkat */}
            <div className="mt-5 rounded-xl bg-gray-50 p-3 text-left text-xs text-gray-600 space-y-1.5 border border-gray-100">
              <div className="flex justify-between">
                <span>No. Nota</span>
                <span className="font-semibold text-gray-800">{invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Tagihan</span>
                <span className="font-bold text-[#8C0000]">{formattedAmount}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Mohon jangan tutup halaman ini</span>
            </div>
          </div>
        )}

        {/* Status Berhasil */}
        {step === 'success' && (
          <div className="py-3">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
            </div>

            <h3 className="text-xl font-bold text-gray-900">
              Pembayaran Berhasil!
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Transaksi {isQRIS ? 'QRIS' : 'Virtual Account'} telah terverifikasi lunas.
            </p>

            <div className="mt-5 rounded-xl bg-green-50/70 p-3.5 text-left text-xs text-gray-700 space-y-1.5 border border-green-100">
              <div className="flex justify-between">
                <span>No. Nota</span>
                <span className="font-semibold">{invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Metode</span>
                <span className="font-semibold">
                  {isQRIS ? 'QRIS' : bankName}
                </span>
              </div>
              <div className="flex justify-between border-t border-green-200/70 pt-1.5 mt-1.5">
                <span className="font-medium">Total Dibayar</span>
                <span className="font-bold text-green-700">{formattedAmount}</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="mt-5 w-full rounded-xl bg-[#8C0000] py-2.5 text-sm font-semibold text-white hover:bg-[#6E0000] transition"
            >
              Selesai
            </button>
          </div>
        )}
      </div>
    </div>
  );
}