import { useState, useEffect, useRef } from 'react';
import {
  UserPlus,
  Search,
  Users,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  KeyRound,
  X,
  ShieldCheck,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

import ConfirmModal from '../../components/ConfirmModal';
import CustomSelect from '../../components/CustomSelect';
import api from '../../services/api';

const STATUS_OPTIONS = ['Aktif', 'Nonaktif'];

const STATUS_LABELS = {
  active: 'Aktif',
  inactive: 'Nonaktif',
  pending: 'Menunggu',
  rejected: 'Ditolak',
};

const STATUS_VALUES = {
  Aktif: 'active',
  Nonaktif: 'inactive',
  Menunggu: 'pending',
  Ditolak: 'rejected',
};

function formatLastLogin(value) {
  if (!value) return 'Belum pernah login';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Belum tersedia';
  }

  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function mapAccount(user) {
  return {
    id: user.id,
    displayId: `KSR-${String(user.id).padStart(3, '0')}`,
    nama: user.name,
    username: user.username || '',
    whatsapp: user.whatsapp || '',
    status: STATUS_LABELS[user.status] || user.status,
    transaksiHariIni: Number(user.transactions_today || 0),
    terakhirLogin: formatLastLogin(user.last_login_at),
  };
}

export default function KelolaAkunKasir() {
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const actionLock = useRef(false);

  // Form tambah akun
  const [showAddForm, setShowAddForm] = useState(false);
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');

  // Modal edit dan reset password
  const [editingAccount, setEditingAccount] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [copied, setCopied] = useState(false);

  // Password akun baru
  const [newCredentials, setNewCredentials] = useState(null);

  // Modal konfirmasi hapus
  const [deleteTarget, setDeleteTarget] = useState(null);

  const getErrorMessage = (err) =>
    err.response?.data?.message ||
    'Terjadi kesalahan. Silakan coba kembali.';

  // Mengambil data langsung dari backend
  const loadAccounts = async () => {
    setLoading(true);

    try {
      const response = await api.get('/users/cashiers');

      setAccounts(response.data.data.map(mapAccount));

      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const runAction = async (action) => {
    if (actionLock.current) return;

    actionLock.current = true;
    setBusy(true);
    setError('');
    setSuccessMessage('');

    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  // Tambah akun kasir melalui backend
  const handleAddKasir = async (e) => {
    e.preventDefault();

    if (!nama.trim() || !username.trim()) return;

    await runAction(async () => {
      const response = await api.post('/users/cashiers', {
        name: nama.trim(),
        username: username.trim().toLowerCase(),
      });

      setNewCredentials({
        nama: response.data.data.name,
        username: response.data.data.username,
        password: response.data.data.temporaryPassword,
      });

      setCopied(false);
      setNama('');
      setUsername('');
      setShowAddForm(false);
      setSuccessMessage(response.data.message);

      await loadAccounts();
    });
  };

  // Mengubah status akun
  const handleChangeStatus = async (id, status) => {
    await runAction(async () => {
      const response = await api.patch(
        `/users/cashiers/${id}/status`,
        { status }
      );

      setSuccessMessage(response.data.message);

      await loadAccounts();
    });
  };

  // Aktif dan nonaktif
  const handleToggleStatus = async (id) => {
    const account = accounts.find((acc) => acc.id === id);

    if (!account) return;

    if (!STATUS_OPTIONS.includes(account.status)) return;

    const nextStatus =
      account.status === 'Aktif' ? 'inactive' : 'active';

    await handleChangeStatus(id, nextStatus);
  };

  // Reset password langsung oleh Owner
  const handleDirectResetPassword = async () => {
    if (!editingAccount) return;

    const confirmed = window.confirm(
      'Reset password akan membatalkan sesi login kasir sebelumnya. Lanjutkan?'
    );

    if (!confirmed) return;

    await runAction(async () => {
      const response = await api.patch(
        `/users/cashiers/${editingAccount.id}/reset-password`
      );

      setTempPassword(response.data.data.temporaryPassword);
      setCopied(false);
      setSuccessMessage(response.data.message);

      await loadAccounts();
    });
  };

  // Menyalin password sementara
  const handleCopyTempPassword = async (
    password = tempPassword
  ) => {
    if (!password) return;

    try {
      await navigator.clipboard.writeText(password);

      setCopied(true);

      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(
        'Password gagal disalin. Silakan salin secara manual.'
      );
    }
  };

  // Simpan perubahan profil dan status
  const handleSaveEdit = async (e) => {
    e.preventDefault();

    if (
      !editingAccount ||
      !editingAccount.nama.trim() ||
      !editingAccount.username.trim()
    ) {
      return;
    }

    await runAction(async () => {
      const originalAccount = accounts.find(
        (acc) => acc.id === editingAccount.id
      );

      if (!originalAccount) {
        throw new Error('Akun tidak ditemukan');
      }

      await api.put(
        `/users/cashiers/${editingAccount.id}`,
        {
          name: editingAccount.nama.trim(),
          username: editingAccount.username
            .trim()
            .toLowerCase(),
        }
      );

      // Status hanya dapat diubah sesuai aturan backend
      if (
        STATUS_OPTIONS.includes(originalAccount.status) &&
        STATUS_OPTIONS.includes(editingAccount.status) &&
        originalAccount.status !== editingAccount.status
      ) {
        try {
          await api.patch(
            `/users/cashiers/${editingAccount.id}/status`,
            {
              status: STATUS_VALUES[editingAccount.status],
            }
          );
        } catch (err) {
          await loadAccounts();

          setError(
            `Profil berhasil disimpan, tetapi status gagal diubah: ${getErrorMessage(err)}`
          );

          return;
        }
      }

      setEditingAccount(null);
      setTempPassword('');
      setCopied(false);

      setSuccessMessage(
        'Perubahan akun kasir berhasil disimpan'
      );

      await loadAccounts();
    });
  };

  // Menghapus akses akun kasir
  const confirmDeleteKasir = async () => {
    if (!deleteTarget) return;

    await runAction(async () => {
      const response = await api.delete(
        `/users/cashiers/${deleteTarget.id}`
      );

      setDeleteTarget(null);
      setEditingAccount(null);
      setTempPassword('');
      setCopied(false);

      setSuccessMessage(response.data.message);

      await loadAccounts();
    });
  };

  const filteredAccounts = accounts.filter((acc) => {
    const keyword = search.toLowerCase();

    const matchSearch =
      acc.nama.toLowerCase().includes(keyword) ||
      acc.username.toLowerCase().includes(keyword) ||
      acc.displayId.toLowerCase().includes(keyword);

    const matchStatus =
      statusFilter === 'Semua' ||
      acc.status === statusFilter;

    return matchSearch && matchStatus;
  });

  const activeCount = accounts.filter(
    (a) => a.status === 'Aktif'
  ).length;

  const inactiveCount = accounts.filter(
    (a) => a.status === 'Nonaktif'
  ).length;

  const pendingCount = accounts.filter(
    (a) => a.status === 'Menunggu'
  ).length;

  return (
    <div className="space-y-6">
      {/* HEADER JUDUL */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">
            Kelola Akun Kasir
          </h2>

          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Atur akun akses kasir dan status aktif staf bengkel
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer self-start sm:self-auto outline-none disabled:opacity-50"
        >
          <UserPlus size={17} strokeWidth={2.5} />
          <span>Tambah Akun Kasir</span>
        </button>
      </div>

      {/* NOTIFIKASI ERROR */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 text-red-700 p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-3"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* NOTIFIKASI BERHASIL */}
      {successMessage && (
        <div className="bg-green-50 text-green-700 p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-3">
          <span>{successMessage}</span>

          <button
            type="button"
            onClick={() => setSuccessMessage('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* 3 KARTU RINGKASAN AKUN */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#8C0000] text-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
            <Users size={20} />
          </div>

          <div>
            <p className="text-xs text-gray-200 font-semibold">
              Total Akun Kasir
            </p>

            <p className="text-2xl font-black text-[#FFE100] mt-0.5">
              {accounts.length} Staf
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-green-100 text-green-700 flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} />
          </div>

          <div>
            <p className="text-xs text-gray-500 font-semibold">
              Akun Aktif
            </p>

            <p className="text-2xl font-black text-[#260000] mt-0.5">
              {activeCount} Kasir
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
            <XCircle size={20} />
          </div>

          <div>
            <p className="text-xs text-gray-500 font-semibold">
              Akun Dinonaktifkan
            </p>

            <p className="text-2xl font-black text-[#260000] mt-0.5">
              {inactiveCount} Kasir
            </p>
          </div>
        </div>
      </div>

      {/* NOTIFIKASI PERSETUJUAN AKUN */}
      {pendingCount > 0 && (
        <div className="bg-yellow-50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck
              size={22}
              className="text-[#8C0000]"
            />

            <div>
              <p className="text-sm font-extrabold text-[#260000]">
                {pendingCount} akun menunggu persetujuan
              </p>

              <p className="text-xs text-gray-600">
                Tinjau pendaftaran akun kasir baru.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter('Menunggu')}
            className="px-4 py-2 rounded-full bg-[#FFE100] text-[#260000] text-xs font-extrabold cursor-pointer"
          >
            Lihat Pengajuan
          </button>
        </div>
      )}

      {/* FORM TAMBAH AKUN KASIR */}
      {showAddForm && (
        <form
          onSubmit={handleAddKasir}
          className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-[#260000] text-base">
                Daftarkan Akun Kasir Baru
              </h3>

              <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1.5">
                <ShieldCheck
                  size={14}
                  className="text-green-600"
                />

                <span>
                  Password dibuat otomatis dan disimpan
                  dalam bentuk hash di database
                </span>
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 cursor-pointer outline-none"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Nama Lengkap Kasir *
              </label>

              <input
                type="text"
                required
                maxLength={100}
                disabled={busy}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Andi Saputra"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Username Login *
              </label>

              <input
                type="text"
                required
                minLength={3}
                maxLength={50}
                
                disabled={busy}
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase())
                }
                placeholder="Contoh: andi.kasir"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-full bg-[#8C0000] hover:bg-[#260000] text-white text-xs font-extrabold transition cursor-pointer outline-none disabled:opacity-50"
            >
              {busy ? 'Memproses...' : 'Daftarkan Kasir'}
            </button>
          </div>
        </form>
      )}

      {/* FILTER DAN TABEL DAFTAR AKUN */}
      <div className="bg-white rounded-3xl shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              size={16}
              className="absolute left-3.5 top-3 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, username, atau ID kasir"
              className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-full outline-none focus:ring-2 focus:ring-[#8C0000]/25"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              'Semua',
              'Aktif',
              'Nonaktif',
              'Menunggu',
              'Ditolak',
            ].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer outline-none ${
                  statusFilter === st
                    ? 'bg-[#260000] text-white'
                    : 'bg-[#FBF8F8] text-[#260000] hover:bg-gray-100'
                }`}
              >
                {st}
              </button>
            ))}

            <button
              type="button"
              disabled={busy || loading}
              onClick={() => {
                setError('');
                loadAccounts();
              }}
              title="Muat ulang daftar akun"
              className="p-2 rounded-full bg-gray-100 text-[#8C0000] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                <th className="py-3 pr-3">
                  ID & Nama Kasir
                </th>

                <th className="py-3 px-3">
                  Username
                </th>

                <th className="py-3 px-3">
                  Aktivitas Terakhir
                </th>

                <th className="py-3 px-3 text-center">
                  Status Akses
                </th>

                <th className="py-3 pl-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-gray-500"
                  >
                    Memuat data akun kasir...
                  </td>
                </tr>
              )}

              {!loading &&
                filteredAccounts.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-gray-500"
                    >
                      {error
                        ? 'Data akun tidak dapat ditampilkan'
                        : 'Tidak ada akun kasir yang ditemukan'}
                    </td>
                  </tr>
                )}

              {!loading &&
                filteredAccounts.map((acc) => {
                  const isActive = acc.status === 'Aktif';

                  const isPending =
                    acc.status === 'Menunggu';

                  const canToggle =
                    STATUS_OPTIONS.includes(acc.status);

                  const statusColor = isActive
                    ? 'bg-green-100 text-green-700'
                    : isPending
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-red-100 text-red-700';

                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-gray-50/80 transition"
                    >
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#8C0000] text-[#FFE100] font-black text-xs flex items-center justify-center shrink-0">
                            {acc.nama.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <p className="font-extrabold text-[#260000]">
                              {acc.nama}
                            </p>

                            <p className="text-[11px] font-semibold text-gray-400">
                              {acc.displayId}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-xs font-bold text-gray-700">
                        @{acc.username}
                      </td>

                      <td className="py-3.5 px-3 text-xs text-gray-500">
                        <p>{acc.terakhirLogin}</p>

                        <p className="text-[11px] text-[#8C0000] font-semibold">
                          {acc.transaksiHariIni} nota hari ini
                        </p>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={busy || !canToggle}
                          onClick={() =>
                            handleToggleStatus(acc.id)
                          }
                          title={
                            canToggle
                              ? 'Klik untuk mengubah status aktif/nonaktif'
                              : acc.status
                          }
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold transition outline-none ${statusColor} ${
                            canToggle
                              ? 'cursor-pointer'
                              : 'cursor-default'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />

                          {acc.status}
                        </button>
                      </td>

                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* PERSETUJUAN AKUN BARU */}
                          {isPending && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleChangeStatus(
                                    acc.id,
                                    'active'
                                  )
                                }
                                title="Setujui akun kasir"
                                className="w-8 h-8 rounded-full bg-green-100 text-green-700 hover:bg-green-600 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 size={16} />
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Tolak pendaftaran ${acc.nama}?`
                                    )
                                  ) {
                                    handleChangeStatus(
                                      acc.id,
                                      'rejected'
                                    );
                                  }
                                }}
                                title="Tolak akun kasir"
                                className="w-8 h-8 rounded-full bg-red-100 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                              >
                                <XCircle size={16} />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingAccount({ ...acc });
                              setTempPassword('');
                              setCopied(false);
                              setError('');
                            }}
                            title="Edit profil & reset password kasir"
                            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none disabled:opacity-50"
                          >
                            <Pencil size={14} />
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(acc)}
                            title="Hapus akun kasir"
                            className="w-8 h-8 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none disabled:opacity-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL EDIT AKUN DAN RESET PASSWORD */}
      {editingAccount && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-visible"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 rounded-t-3xl flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">
                  Edit Akun Kasir
                </h3>

                <p className="text-[11px] text-[#FFE100] font-semibold">
                  {editingAccount.displayId} · @
                  {editingAccount.username}
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditingAccount(null);
                  setTempPassword('');
                  setCopied(false);
                }}
                className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer outline-none"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs sm:text-sm">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Lengkap Kasir
                </label>

                <input
                  type="text"
                  required
                  maxLength={100}
                  disabled={busy}
                  value={editingAccount.nama}
                  onChange={(e) =>
                    setEditingAccount({
                      ...editingAccount,
                      nama: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Username
                  </label>

                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={50}
                    
                    disabled={busy}
                    value={editingAccount.username}
                    onChange={(e) =>
                      setEditingAccount({
                        ...editingAccount,
                        username: e.target.value.toLowerCase(),
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Status Akun
                  </label>

                  {STATUS_OPTIONS.includes(
                    editingAccount.status
                  ) ? (
                    <CustomSelect
                      value={editingAccount.status}
                      onChange={(val) => {
                        if (!actionLock.current) {
                          setEditingAccount({
                            ...editingAccount,
                            status: val,
                          });
                        }
                      }}
                      options={STATUS_OPTIONS}
                    />
                  ) : (
                    <div className="px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-gray-600">
                      {editingAccount.status}
                    </div>
                  )}
                </div>
              </div>

              {/* RESET PASSWORD LANGSUNG OLEH OWNER */}
              <div className="p-3.5 rounded-2xl bg-[#FBF8F8] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <KeyRound
                      size={16}
                      className="text-[#8C0000] mt-0.5 shrink-0"
                    />

                    <div>
                      <p className="text-xs font-bold text-[#260000]">
                        Reset Password Kasir
                      </p>

                      <p className="text-[11px] text-gray-500">
                        Atur ulang langsung menjadi password
                        sementara baru
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      busy ||
                      !STATUS_OPTIONS.includes(
                        editingAccount.status
                      )
                    }
                    onClick={handleDirectResetPassword}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-[11px] font-extrabold transition cursor-pointer shrink-0 outline-none disabled:opacity-50"
                  >
                    <RefreshCw size={12} />

                    <span>
                      {tempPassword
                        ? 'Buat Ulang'
                        : 'Reset Sekarang'}
                    </span>
                  </button>
                </div>

                {tempPassword && (
                  <div className="p-3 rounded-xl bg-green-50 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-green-800 uppercase">
                        Password Berhasil Direset
                      </p>

                      <p className="font-mono text-sm font-black text-[#260000] mt-0.5 select-all break-all">
                        {tempPassword}
                      </p>

                      <p className="text-[10px] text-gray-500 mt-1">
                        Simpan sebelum menutup modal.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyTempPassword()
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0 outline-none"
                    >
                      {copied ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )}

                      <span>
                        {copied ? 'Tersalin' : 'Salin'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setDeleteTarget(editingAccount)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition cursor-pointer outline-none disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  <span>Hapus</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditingAccount(null);
                      setTempPassword('');
                      setCopied(false);
                    }}
                    className="px-4 py-2.5 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
                  >
                    Batal
                  </button>

                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs shadow-xs transition cursor-pointer outline-none disabled:opacity-50"
                  >
                    {busy
                      ? 'Memproses...'
                      : 'Simpan Perubahan'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PASSWORD AKUN BARU */}
      {newCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-[#8C0000] text-white p-5">
              <h3 className="font-extrabold text-base">
                Akun Kasir Berhasil Dibuat
              </h3>

              <p className="text-xs text-[#FFE100] mt-1">
                {newCredentials.nama}
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-[#FBF8F8] p-4 rounded-2xl">
                <p className="text-xs text-gray-500 font-bold">
                  Username
                </p>

                <p className="font-mono font-bold text-[#260000]">
                  {newCredentials.username}
                </p>
              </div>

              <div className="bg-green-50 p-4 rounded-2xl">
                <p className="text-xs text-green-800 font-bold">
                  Password Sementara
                </p>

                <p className="font-mono font-black text-[#260000] select-all break-all mt-1">
                  {newCredentials.password}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyTempPassword(
                      newCredentials.password
                    )
                  }
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-600 text-white text-xs font-bold cursor-pointer"
                >
                  {copied ? (
                    <Check size={14} />
                  ) : (
                    <Copy size={14} />
                  )}

                  {copied
                    ? 'Tersalin'
                    : 'Salin Password'}
                </button>
              </div>

              <p className="text-xs text-gray-500">
                Simpan dan berikan password ini secara
                pribadi kepada kasir. Password tidak dapat
                dilihat kembali setelah modal ditutup.
              </p>

              {error && (
                <p className="text-xs text-red-700">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setNewCredentials(null);
                  setCopied(false);
                }}
                className="w-full py-2.5 rounded-full bg-[#FFE100] text-[#260000] font-extrabold text-sm cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS AKUN */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Akun Kasir"
        subtitle={
          deleteTarget
            ? `${deleteTarget.displayId} · @${deleteTarget.username}`
            : ''
        }
        message="Apakah Anda yakin ingin menghapus akses akun kasir ini? Riwayat transaksi tetap tersimpan."
        itemName={deleteTarget?.nama}
        confirmLabel={
          busy ? 'Memproses...' : 'Ya, Hapus Akun'
        }
        onConfirm={confirmDeleteKasir}
        onCancel={() => {
          if (!actionLock.current) {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
