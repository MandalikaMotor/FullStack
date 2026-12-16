import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IdCard, User, Smartphone, Lock,
  Eye, EyeOff, Check, Info
} from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import api from '../../services/api';

export default function Register() {
  const role = 'kasir';

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const getPasswordStrength = (pwd) => {
    if (!pwd) return 0;
    if (pwd.length < 8) return 1;

    let score = 1;

    if (/[A-Z]/.test(pwd) || /[0-9]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd) && /[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd) || pwd.length >= 12) score++;

    return score;
  };

  const strength = getPasswordStrength(password);

  const strengthConfig = {
    0: {
      label: '-',
      barColor: 'bg-gray-200',
      textColor: 'text-gray-400',
    },
    1: {
      label: password.length < 8 ? 'Terlalu pendek' : 'Lemah',
      barColor: 'bg-red-500',
      textColor: 'text-red-600',
    },
    2: {
      label: 'Cukup',
      barColor: 'bg-amber-400',
      textColor: 'text-amber-600',
    },
    3: {
      label: 'Kuat',
      barColor: 'bg-green-500',
      textColor: 'text-green-600',
    },
    4: {
      label: 'Sangat Kuat',
      barColor: 'bg-emerald-600',
      textColor: 'text-emerald-700',
    },
  };

  const currentStrength = strengthConfig[strength];

  const handleRegister = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError('');

    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Kata sandi dan ulangi kata sandi tidak sama!');
      return;
    }

    if (!agreed) {
      setError('Harap setujui Syarat & Ketentuan terlebih dahulu.');
      return;
    }

    try {
      setLoading(true);

      const response = await api.post('/auth/register', {
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        whatsapp: whatsapp.trim(),
        password,
        confirmPassword,
        role,
        agreed,
      });

      if (!response.data.success) {
        setError(response.data.message || 'Pendaftaran gagal.');
        return;
      }

      setFullName(fullName.trim());
      setUsername(username.trim().toLowerCase());
      setPassword('');
      setConfirmPassword('');
      setIsSubmitted(true);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Tidak dapat terhubung ke server. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout mode="register" showOnlineStatus={false}>
      {!isSubmitted ? (
        <>
          <h2 className="text-2xl font-extrabold text-[#260000]">
            Buat Akun Baru
          </h2>

          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Daftar sebagai Kasir
          </p>

          {/* Switcher Role */}
          <div className="grid grid-cols-2 bg-[#F3EFEF] p-1 rounded-full mt-4">
            <button
              type="button"
              className="py-2 rounded-full text-xs sm:text-sm font-bold bg-[#FFE100] text-[#260000] shadow-xs"
            >
              Kasir
            </button>

            <button
              type="button"
              disabled
              title="Akun Owner dibuat oleh administrator"
              className="py-2 rounded-full text-xs sm:text-sm font-bold text-gray-400 cursor-not-allowed"
            >
              Owner
            </button>
          </div>

          <form
            onSubmit={handleRegister}
            className="mt-4 space-y-3.5"
          >
            {/* Pesan Error */}
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3"
              >
                {error}
              </div>
            )}

            {/* Nama Lengkap */}
            <div>
              <label className="block text-xs font-bold text-[#260000] mb-1">
                Nama lengkap
              </label>

              <div className="relative">
                <IdCard
                  size={17}
                  className="absolute left-3.5 top-3 text-[#8C0000]"
                />

                <input
                  type="text"
                  required
                  maxLength={100}
                  disabled={loading}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
                />
              </div>
            </div>

            {/* Username dan WhatsApp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#260000] mb-1">
                  Username
                </label>

                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3 top-3 text-[#8C0000]"
                  />

                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    disabled={loading}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#260000] mb-1">
                  No. WhatsApp
                </label>

                <div className="relative">
                  <Smartphone
                    size={16}
                    className="absolute left-3 top-3 text-[#8C0000]"
                  />

                  <input
                    type="tel"
                    required
                    maxLength={20}
                    disabled={loading}
                    autoComplete="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
                  />
                </div>
              </div>
            </div>

            {/* Kata Sandi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#260000] mb-1">
                  Kata sandi
                </label>

                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3 top-3 text-[#8C0000]"
                  />

                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    disabled={loading}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="********"
                    className="w-full pl-9 pr-8 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                    className="absolute right-2.5 top-3 text-gray-500 cursor-pointer"
                  >
                    {showPass ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#260000] mb-1">
                  Ulangi kata sandi
                </label>

                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3 top-3 text-[#8C0000]"
                  />

                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    disabled={loading}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="********"
                    className="w-full pl-9 pr-8 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                    className="absolute right-2.5 top-3 text-gray-500 cursor-pointer"
                  >
                    {showConfirmPass ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Indikator Kekuatan Kata Sandi */}
            <div className="space-y-1 pt-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((bar) => (
                  <div
                    key={bar}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength >= bar
                        ? currentStrength.barColor
                        : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className={`font-semibold ${currentStrength.textColor}`}>
                  Kekuatan: {currentStrength.label}
                </span>

                <span
                  className={
                    password.length > 0 && password.length < 8
                      ? 'text-red-500 font-medium'
                      : 'text-gray-400'
                  }
                >
                  Min. 8 karakter
                </span>
              </div>
            </div>

            {/* Syarat dan Ketentuan */}
            <div className="flex items-start gap-2 pt-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={agreed}
                aria-label="Setujui syarat dan ketentuan"
                disabled={loading}
                onClick={() => setAgreed(!agreed)}
                className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                  agreed
                    ? 'bg-[#FFE100] text-[#260000]'
                    : 'border border-gray-300'
                }`}
              >
                {agreed && <Check size={11} strokeWidth={3} />}
              </button>

              <p className="text-xs text-gray-600 leading-snug">
                Saya menyetujui{' '}
                <span className="font-bold text-[#8C0000]">
                  Syarat & Ketentuan
                </span>{' '}
                penggunaan sistem kasir
              </p>
            </div>

            {/* Tombol Daftar */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-sm shadow-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Mendaftarkan akun...' : 'Daftar'}
            </button>
          </form>

          <p className="text-center text-[11px] text-gray-400 mt-3">
            Akun baru akan diaktifkan setelah disetujui Owner
          </p>

          <Link
            to="/login"
            className="mt-3 w-full py-2.5 rounded-full border-2 border-[#8C0000] text-[#8C0000] hover:bg-[#8C0000] hover:text-white font-bold text-sm flex items-center justify-center transition"
          >
            Sudah punya akun? Masuk
          </Link>
        </>
      ) : (
        /* Pendaftaran Berhasil */
        <div className="text-center py-2">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <div className="w-14 h-14 rounded-full bg-[#16D629] text-[#260000] flex items-center justify-center shadow-sm">
              <Check size={30} strokeWidth={3} />
            </div>
          </div>

          <h2 className="text-2xl font-extrabold text-[#260000]">
            Pendaftaran Berhasil
          </h2>

          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Akun kamu sudah dibuat dan menunggu persetujuan Owner.
          </p>

          {/* Ringkasan Data */}
          <div className="bg-[#F6F2F2] rounded-2xl p-4 mt-6 text-left divide-y divide-gray-200/80 text-xs sm:text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-gray-500">Nama</span>
              <span className="font-bold text-[#260000]">
                {fullName}
              </span>
            </div>

            <div className="py-2.5 flex justify-between">
              <span className="text-gray-500">Username</span>
              <span className="font-bold text-[#260000]">
                {username}
              </span>
            </div>

            <div className="py-2.5 flex justify-between">
              <span className="text-gray-500">Peran</span>
              <span className="font-bold text-[#260000] capitalize">
                {role}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between">
              <span className="text-gray-500">Status</span>
              <span className="px-3 py-1 rounded-full bg-[#FFF3B0] text-[#7A5D00] font-bold text-xs">
                Menunggu persetujuan
              </span>
            </div>
          </div>

          <div className="mt-4 bg-[#FFF6C7] text-[#664D00] px-4 py-3 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold">
            <Info size={16} className="shrink-0" />
            <span>
              Silakan hubungi Owner untuk mengaktifkan akun kamu.
            </span>
          </div>

          <Link
            to="/login"
            className="mt-5 w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-sm flex items-center justify-center shadow-sm transition"
          >
            Kembali ke Login
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}