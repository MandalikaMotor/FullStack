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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4F5F7]">
      {/* PANEL KIRI: Gambar Bengkel + Lapisan Merah Transparan */}
      <div className="relative overflow-hidden lg:w-1/2 bg-[#260000] text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
        {/* 1. Gambar Latar */}
        <img
          src="\public\bengkel-bg.jpg"
          alt="Bengkel Mandalika Motor"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* 2. Lapisan Merah Transparan (ubah /75 ke /65 agar gambar makin terlihat atau /85 agar lebih pekat) */}
        <div className="absolute inset-0 bg-[#8C0000]/90" />

        {/* 3. Konten Utama */}
        <div className="relative z-10">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#FFE100] flex items-center justify-center shadow-xs mb-5">
            <span className="text-2xl font-black text-[#8C0000]">M</span>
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
                <p className="text-xs sm:text-sm text-red-100/90 mt-3 max-w-md leading-relaxed">
                  Catat servis, terima pembayaran, dan pantau stok suku cadang dalam satu tempat.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl sm:text-3xl font-extrabold leading-snug">
                  Bergabung dengan tim Mandalika Motor.
                </h2>
                <p className="text-xs sm:text-sm text-red-100/90 mt-3 max-w-md leading-relaxed">
                  Buat akun untuk mulai mencatat servis, menerima pembayaran, dan memantau stok.
                </p>
              </>
            )}
          </div>

          {/* Daftar Fitur / Langkah */}
          <div className="hidden md:flex flex-col gap-2.5 mt-8 max-w-md">
            {mode === 'login'
              ? loginHighlights.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-3 bg-[#260000]/45 px-4 py-2.5 rounded-lg border border-white/15"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
                        <Icon size={15} strokeWidth={2.5} />
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-white">{item.text}</span>
                    </div>
                  );
                })
              : registerSteps.map((step) => (
                  <div
                    key={step.num}
                    className="flex items-center gap-3 bg-[#260000]/45 px-4 py-2.5 rounded-lg border border-white/15"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#FFE100] text-[#8C0000] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-white">{step.text}</span>
                  </div>
                ))}
          </div>
        </div>

        {/* Footer Copyright */}
        <p className="relative z-10 text-xs text-red-100/80 mt-6 lg:mt-0">
          © 2026 Mandalika Motor
        </p>
      </div>

      {/* PANEL KANAN: Area Form */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-10 bg-white">
        <div className="flex flex-col items-end gap-1.5 text-right mb-4">
          <span className="text-xs font-medium text-gray-500">{todayFormatted}</span>
          {showOnlineStatus && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Sistem online
            </span>
          )}
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xs border border-gray-200/90 p-6 sm:p-8">
            {children}
          </div>
        </div>

        <div className="h-2" />
      </div>
    </div>
  );
}