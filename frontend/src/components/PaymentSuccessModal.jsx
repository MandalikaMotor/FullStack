import { CheckCircle2, Printer, PlusCircle, X } from 'lucide-react';
import { formatRupiah } from '../utils/formatRupiah';

export default function PaymentSuccessModal({
  isOpen,
  transaction,
  onClose,
  onPrintReceipt,
}) {
  if (!isOpen || !transaction) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-success-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden border border-gray-100">
        {/* Header Gradasi Mandalika Motor */}
        <div className="relative bg-gradient-to-r from-[#8C0000] via-[#6B0000] to-[#260000] px-6 pt-6 pb-8 text-white text-center">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi pembayaran"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer outline-none"
          >
            <X size={16} />
          </button>

          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFE100] text-[#8C0000] flex items-center justify-center shadow-md">
            <CheckCircle2 size={38} strokeWidth={2.5} />
          </div>

          <h3
            id="payment-success-title"
            className="text-xl font-black tracking-tight mt-3.5"
          >
            Pembayaran Berhasil
          </h3>
          <p className="text-xs text-red-100/85 mt-1">
            Transaksi telah tercatat di sistem Mandalika Motor
          </p>
        </div>

        {/* Rincian Pembayaran */}
        <div className="p-6 space-y-4 text-xs sm:text-sm">
          <div className="rounded-2xl bg-[#FAF6F5] border border-red-100/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 font-medium">No. Nota</span>
              <span className="font-extrabold text-[#8C0000]">{transaction.nota}</span>
            </div>

            {transaction.pelanggan && (
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Pelanggan</span>
                <span className="font-bold text-[#260000]">{transaction.pelanggan}</span>
              </div>
            )}

            {transaction.kendaraan && (
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Kendaraan</span>
                <span className="font-semibold text-gray-700">{transaction.kendaraan}</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-gray-500 font-medium">Metode Pembayaran</span>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-xs font-extrabold text-[#260000]">
                {transaction.metode}
              </span>
            </div>

            <div className="pt-2 border-t border-red-100 flex items-center justify-between">
              <span className="font-bold text-[#260000]">Total Dibayar</span>
              <span className="text-lg font-black text-[#8C0000]">
                {formatRupiah(transaction.total)}
              </span>
            </div>

            {typeof transaction.kembalian === 'number' && transaction.kembalian > 0 && (
              <div className="flex items-center justify-between text-xs pt-1 border-t border-dashed border-gray-200">
                <span className="text-gray-500 font-semibold">Kembalian</span>
                <span className="font-extrabold text-emerald-700">
                  {formatRupiah(transaction.kembalian)}
                </span>
              </div>
            )}
          </div>

          {/* Tombol Aksi */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {onPrintReceipt && (
              <button
                type="button"
                onClick={onPrintReceipt}
                className="flex-1 py-3 px-4 rounded-xl bg-[#FAF6F5] hover:bg-red-50 border border-red-200 text-[#8C0000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer outline-none"
              >
                <Printer size={16} />
                <span>Cetak Struk</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer outline-none"
            >
              <PlusCircle size={16} />
              <span>Selesai</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}