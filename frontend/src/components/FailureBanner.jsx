import { AlertTriangle, RotateCcw, ArrowRight, X } from 'lucide-react';

export default function FailureBanner({
  visible,
  badge = 'PROSES GAGAL',
  title,
  message,
  code,
  onRetry,
  retryLabel = 'Coba Lagi',
  onSecondary,
  secondaryLabel = 'Ganti / Lewati',
  onDismiss,
}) {
  if (!visible) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl bg-[#260000] text-white border-2 border-[#8C0000] p-4 shadow-md"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#8C0000] text-[#FFE100] flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle size={20} strokeWidth={2.4} />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-[#FFE100] text-[#260000] text-[10px] font-black uppercase tracking-wide">
                {badge}
              </span>
              {code && (
                <span className="text-[11px] font-mono text-[#FFE100]/90 font-semibold">
                  {code}
                </span>
              )}
            </div>

            <h4 className="text-sm font-extrabold text-white leading-snug">
              {title}
            </h4>
            <p className="text-xs text-white/80 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer outline-none"
            >
              <span>{secondaryLabel}</span>
              <ArrowRight size={13} />
            </button>
          )}

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3.5 py-2 rounded-xl bg-[#FFE100] hover:bg-[#f2d500] text-[#260000] font-extrabold text-xs inline-flex items-center gap-1.5 transition cursor-pointer outline-none"
            >
              <RotateCcw size={13} />
              <span>{retryLabel}</span>
            </button>
          )}

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tutup tampilan gagal"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer outline-none"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}