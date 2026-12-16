import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title = 'Konfirmasi Tindakan',
  subtitle = 'Mandalika Motor',
  message,
  itemName,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        style={{ boxShadow: '0 22px 55px rgba(0, 0, 0, 0.55)' }}
        className="w-full max-w-md rounded-3xl bg-[#8C0000] overflow-hidden outline-none"
      >
        {/* Header Merah Marun Mandalika */}
        <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
              <AlertTriangle size={19} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="font-extrabold text-base leading-tight">{title}</h3>
              <p className="text-[11px] text-[#FFE100] font-semibold">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer outline-none focus:outline-none"
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>

        {/* Isi Peringatan */}
        <div className="bg-white rounded-t-3xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2.5 text-xs sm:text-sm text-gray-600">
            <p>{message}</p>
            {itemName && (
              <div className="p-3.5 rounded-2xl bg-[#FBF8F8] font-extrabold text-[#260000]">
                {itemName}
              </div>
            )}
            <p className="text-[11px] text-red-600 font-semibold">
              Tindakan ini tidak dapat dibatalkan setelah dikonfirmasi.
            </p>
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-full bg-[#F5F1F1] hover:bg-gray-200 text-[#260000] font-bold text-xs transition cursor-pointer outline-none focus:outline-none"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-5 py-2.5 rounded-full bg-[#8C0000] hover:bg-[#260000] text-[#FFE100] font-extrabold text-xs transition cursor-pointer outline-none focus:outline-none"
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}