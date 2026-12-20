import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, Check, AlertCircle } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import api, { getApiErrorMessage } from '../../services/api';

const ALLOW_OFFLINE_FALLBACK =
  import.meta.env.DEV || import.meta.env.VITE_ALLOW_DEV_FALLBACK === 'true';

export default function Login() {
  const [role, setRole] = useState('kasir');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  const persistSessionAndRedirect = (userPayload, token, targetRole) => {
    const userData = {
      ...userPayload,
      role: targetRole,
      token,
      rememberMe,
    };

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));

    if (targetRole === 'owner') {
      navigate('/owner/dashboard');
    } else {
      navigate('/kasir/transaksi');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMsg('');
    setIsLoading(true);

    const cleanUsername = username.trim();

    try {
      const { data } = await api.post('/auth/login', {
        username: cleanUsername,
        password,
        role,
      });

      const resolvedToken = data?.token || data?.data?.token;
      const resolvedUser = data?.user || data?.data?.user;

      if (!resolvedToken || !resolvedUser) {
        if (ALLOW_OFFLINE_FALLBACK) {
          persistSessionAndRedirect(
            {
              id: `dev-${role}`,
              name: cleanUsername || (role === 'owner' ? 'Owner' : 'Kasir'),
              username: cleanUsername || role,
              email: `${cleanUsername || role}@mandalika.local`,
              offlineMode: true,
            },
            'dev-local-token',
            role
          );
          return;
        }
        setErrorMsg(data?.message || 'Respons login dari server tidak valid.');
        return;
      }

      const loggedInRole = resolvedUser.role || role;
      persistSessionAndRedirect(resolvedUser, resolvedToken, loggedInRole);
    } catch (error) {
      const status = error?.response?.status;
      const isNetworkOrServerDown =
        !error?.response || error?.code === 'ERR_NETWORK' || status >= 500;

      if (ALLOW_OFFLINE_FALLBACK && isNetworkOrServerDown) {
        persistSessionAndRedirect(
          {
            id: `dev-${role}`,
            name: cleanUsername || (role === 'owner' ? 'Owner' : 'Kasir'),
            username: cleanUsername || role,
            email: `${cleanUsername || role}@mandalika.local`,
            offlineMode: true,
          },
          'dev-local-token',
          role
        );
        return;
      }

      setErrorMsg(getApiErrorMessage(error, 'Gagal terhubung ke server autentikasi.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout mode="login" showOnlineStatus={true}>
      <h2 className="text-2xl font-extrabold text-[#260000]">Selamat Datang</h2>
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
            onClick={() => {
              setRole(item);
              setErrorMsg('');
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
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Input Username */}
        <div>
          <label className="block text-xs font-bold text-[#260000] mb-1.5">Username</label>
          <div className="relative">
            <User size={17} className="absolute left-3.5 top-3 text-[#8C0000]" />
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
            />
          </div>
        </div>

        {/* Input Kata Sandi */}
        <div>
          <label className="block text-xs font-bold text-[#260000] mb-1.5">Kata sandi</label>
          <div className="relative">
            <Lock size={17} className="absolute left-3.5 top-3 text-[#8C0000]" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#F5F1F1] border-2 border-transparent focus:border-[#FFE100] focus:bg-white rounded-xl outline-none transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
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
            onClick={() => alert('Silakan hubungi Owner bengkel untuk reset kata sandi.')}
            className="font-bold text-[#8C0000] hover:underline cursor-pointer"
          >
            Lupa kata sandi?
          </button>
        </div>

        {/* Tombol Masuk */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] disabled:opacity-60 text-[#260000] font-extrabold text-sm shadow-sm transition cursor-pointer mt-2"
        >
          {isLoading ? 'Memproses...' : 'Masuk'}
        </button>
      </form>

      <p className="text-center text-[11px] text-gray-400 mt-4">
        Butuh bantuan? Hubungi Owner bengkel
      </p>
    </AuthLayout>
  );
}