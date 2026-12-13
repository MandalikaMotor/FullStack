import { CreditCard, Box, FileText } from 'lucide-react';

export default function AuthLayout({
  mode = 'login',
  showOnlineStatus = false,
  children,
}) {
  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const loginHighlights = [
    { icon: CreditCard, text: 'Pembayaran QRIS, Virtual Account & Tunai' },
    { icon: Box, text: 'Stok suku cadang & reminder restock' },
    { icon: FileText, text: 'Nota digital & laporan transaksi otomatis' },
  ];

  const registerSteps = [
    { num: '1', text: 'Isi data diri & buat kata sandi' },
    { num: '2', text: 'Owner menyetujui akun kamu' },
    { num: '3', text: 'Login dan mulai shift kasir' },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FBF8F8]">
      {/* PANEL KIRI: Warna Solid Merah Mandalika */}
      <div className="relative overflow-hidden lg:w-1/2 bg-[#8C0000] text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
        {/* Ornamen Lingkaran & Gerigi Dekoratif */}
        <div className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -top-8 -left-8 w-48 h-48 rounded-full border border-white/10" />
        <div className="pointer-events-none hidden sm:block absolute -bottom-24 -right-24 w-96 h-96 rounded-full border-[18px] border-dashed border-amber-500/15" />
        <div className="pointer-events-none hidden sm:block absolute -bottom-12 -right-12 w-72 h-72 rounded-full border border-amber-400/20" />
        <div className="pointer-events-none hidden sm:block absolute bottom-10 right-10 w-36 h-36 rounded-full bg-[#260000]/30" />

        {/* Logo & Tagline */}
        <div className="relative z-10">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#FFE100] flex items-center justify-center shadow-lg mb-5">
            <span className="text-2xl sm:text-3xl font-black text-[#8C0000]">M</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Mandalika Motor
          </h1>
          <p className="text-sm sm:text-base font-bold text-[#FFE100] mt-1">
            Bengkel Motor Terbaik
          </p>

          {/* Copywriting Utama */}
          <div className="mt-6 lg:mt-10">
            {mode === 'login' ? (
              <>
                <h2 className="text-xl sm:text-3xl font-extrabold leading-snug">
                  Sistem kasir digital untuk bengkel yang lebih rapi.
                </h2>
                <p className="text-xs sm:text-sm text-gray-200/90 mt-3 max-w-md leading-relaxed">
                  Catat servis, terima pembayaran, dan pantau stok suku cadang dalam satu tempat.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl sm:text-3xl font-extrabold leading-snug">
                  Bergabung dengan tim Mandalika Motor.
                </h2>
                <p className="text-xs sm:text-sm text-gray-200/90 mt-3 max-w-md leading-relaxed">
                  Buat akun untuk mulai mencatat servis, menerima pembayaran, dan memantau stok.
                </p>
              </>
            )}
          </div>

          {/* Daftar Fitur / Langkah */}
          <div className="hidden md:flex flex-col gap-3 mt-8 max-w-md">
            {mode === 'login'
              ? loginHighlights.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-3.5 bg-[#260000]/35 px-4 py-3 rounded-full border border-white/10"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
                        <Icon size={15} strokeWidth={2.5} />
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-white">{item.text}</span>
                    </div>
                  );
                })
              : registerSteps.map((step) => (
                  <div
                    key={step.num}
                    className="flex items-center gap-3.5 bg-[#260000]/35 px-4 py-3 rounded-full border border-white/10"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#FFE100] text-[#8C0000] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-white">{step.text}</span>
                  </div>
                ))}
          </div>
        </div>

        {/* Footer Copyright */}
        <p className="relative z-10 text-xs text-gray-200/75 mt-6 lg:mt-0">
          © 2026 Mandalika Motor
        </p>
      </div>

      {/* PANEL KANAN: Area Form */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-10">
        <div className="flex flex-col items-end gap-1.5 text-right mb-4">
          <span className="text-xs font-medium text-gray-500">{todayFormatted}</span>
          {showOnlineStatus && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              Sistem online
            </span>
          )}
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-[0_10px_40px_rgba(0,0,0,0.06)] border border-gray-100 p-6 sm:p-8">
            {children}
          </div>
        </div>

        <div className="h-2" />
      </div>
    </div>
  );
}