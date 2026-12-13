import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, Users, Check } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import api from '../../services/api';

export default function Login() {
  const [role, setRole] = useState('kasir');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError('');
    setLoading(true);

    try {
      localStorage.removeItem('user');

      const response = await api.post('/auth/login', {
        username: username.trim(),
        password,
        role,
      });

      const data = response.data;

      if (!data.success || !data.token || !data.user) {
        setError(data.message || 'Login gagal.');
        return;
      }

      const userData = {
        ...data.user,
        token: data.token,
      };

      localStorage.setItem('user', JSON.stringify(userData));

      if (data.user.role === 'owner') {
        navigate('/owner/dashboard', { replace: true });
      } else {
        navigate('/kasir/transaksi', { replace: true });
      }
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
    <AuthLayout mode="login" showOnlineStatus={true}>
      <h2 className="text-2xl font-extrabold text-[#260000]">
        Selamat Datang
      </h2>

      <p className="text-xs sm:text-sm text-gray-500 mt-1">
        {role === 'kasir'
          ? 'Masuk untuk memulai shift kasir'
          : 'Masuk untuk memantau operasional bengkel'}
      </p>

      {/* Switcher Role Kasir / Owner */}
      <div className="grid grid-cols-2 bg-[#F3EFEF] p-1 rounded-full mt-5">
        {['kasir', 'owner'].map((item) => (
          <button
            key={item}
            type="button"
            disabled={loading}
            onClick={() => {
              setRole(item);
              setError('');
            }}
            className={`py-2 rounded-full text-xs sm:text-sm font-bold capitalize transition cursor-pointer ${
              role === item
                ? 'bg-[#FFE100] text-[#260000] shadow-xs'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <form onSubmit={handleLogin} className="mt-5 space-y-4">

        {/* Pesan Error */}
        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3"
          >
            {error}
          </div>
        )}

        {/* Input Username */}
        <div>
          <label className="block text-xs font-bold text-[#260000] mb-1.5">
            Username
          </label>

          <div className="relative">
            <User
              size={17}
              className="absolute left-3.5 top-3 text-[#8C0000]"
            />

            <input
              type="text"
              required
              autoComplete="username"
              disabled={loading}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: kasir.mandalika"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
            />
          </div>
        </div>

        {/* Input Kata Sandi */}
        <div>
          <label className="block text-xs font-bold text-[#260000] mb-1.5">
            Kata sandi
          </label>

          <div className="relative">
            <Lock
              size={17}
              className="absolute left-3.5 top-3 text-[#8C0000]"
            />

            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              disabled={loading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="absolute right-3.5 top-3 text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        {/* Ingat Saya & Lupa Kata Sandi */}
        <div className="flex items-center justify-between text-xs pt-0.5">
          <button
            type="button"
            onClick={() => setRememberMe(!rememberMe)}
            className="inline-flex items-center gap-2 font-semibold text-gray-700 cursor-pointer"
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center transition ${
                rememberMe
                  ? 'bg-[#FFE100] text-[#260000]'
                  : 'border border-gray-300 bg-white'
              }`}
            >
              {rememberMe && <Check size={11} strokeWidth={3} />}
            </span>

            Ingat saya
          </button>

          <button
            type="button"
            onClick={() =>
              alert('Silakan hubungi Owner bengkel untuk reset kata sandi.')
            }
            className="font-bold text-[#8C0000] hover:underline cursor-pointer"
          >
            Lupa kata sandi?
          </button>
        </div>

        {/* Tombol Masuk */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-sm shadow-sm transition cursor-pointer mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'Sedang masuk...' : 'Masuk'}
        </button>
      </form>

      {/* Divider "atau" */}
      <div className="relative flex items-center justify-center my-5">
        <div className="border-t border-gray-200 w-full" />
        <span className="bg-white px-3 text-xs text-gray-400">
          atau
        </span>
        <div className="border-t border-gray-200 w-full" />
      </div>

      {/* Tombol Buat Akun Baru */}
      <Link
        to="/register"
        className="w-full py-2.5 rounded-full border-2 border-[#8C0000] text-[#8C0000] hover:bg-[#8C0000] hover:text-white font-bold text-sm flex items-center justify-center gap-2 transition"
      >
        <Users size={17} />
        Buat Akun Baru
      </Link>

      <p className="text-center text-[11px] text-gray-400 mt-4">
        Butuh bantuan? Hubungi Owner bengkel
      </p>
    </AuthLayout>
  );
}