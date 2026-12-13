import { useState, useEffect } from 'react';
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

const STORAGE_KEY = 'mandalika_kasir_accounts_v1';

const STATUS_OPTIONS = ['Aktif', 'Nonaktif'];

const INITIAL_KASIR = [
  {
    id: 'KSR-001',
    nama: 'Bocil Kematian',
    username: 'kasir1',
    status: 'Aktif',
    transaksiHariIni: 23,
    terakhirLogin: 'Hari ini, 07.55 WIB',
  },
  {
    id: 'KSR-002',
    nama: 'Rina Marlina',
    username: 'rina.kasir',
    status: 'Aktif',
    transaksiHariIni: 0,
    terakhirLogin: 'Kemarin, 21.04 WIB',
  },
  {
    id: 'KSR-003',
    nama: 'Dimas Pratama',
    username: 'dimas.pratama',
    status: 'Nonaktif',
    transaksiHariIni: 0,
    terakhirLogin: '10 Nov 2026',
  },
];

function generateTempPassword() {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `MM-${randomDigits}`;
}

export default function KelolaAkunKasir() {
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');

  // Form Tambah Akun Baru
  const [showAddForm, setShowAddForm] = useState(false);
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');

  // Modal Edit & Reset Langsung Password Kasir
  const [editingAccount, setEditingAccount] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [copied, setCopied] = useState(false);

  // State Modal Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_KASIR));
      setAccounts(INITIAL_KASIR);
    } else {
      setAccounts(JSON.parse(saved));
    }
  }, []);

  const saveAccounts = (updated) => {
    setAccounts(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleAddKasir = (e) => {
    e.preventDefault();
    if (!nama.trim() || !username.trim()) return;

    const newAccount = {
      id: `KSR-${String(accounts.length + 1).padStart(3, '0')}`,
      nama: nama.trim(),
      username: username.trim().toLowerCase(),
      status: 'Aktif',
      transaksiHariIni: 0,
      terakhirLogin: 'Menunggu aktivasi login pertama',
    };

    saveAccounts([newAccount, ...accounts]);
    setNama('');
    setUsername('');
    setShowAddForm(false);
  };

  const handleToggleStatus = (id) => {
    const updated = accounts.map((acc) =>
      acc.id === id
        ? { ...acc, status: acc.status === 'Aktif' ? 'Nonaktif' : 'Aktif' }
        : acc
    );
    saveAccounts(updated);
  };

  // Reset Password Langsung oleh Owner
  const handleDirectResetPassword = () => {
    if (!editingAccount) return;
    const generated = generateTempPassword();
    setTempPassword(generated);
    setCopied(false);

    const updated = accounts.map((acc) =>
      acc.id === editingAccount.id
        ? { ...acc, terakhirLogin: 'Password baru saja direset Owner' }
        : acc
    );
    saveAccounts(updated);
  };

  const handleCopyTempPassword = () => {
    if (!tempPassword) return;
    navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingAccount || !editingAccount.nama.trim()) return;

    const updated = accounts.map((acc) =>
      acc.id === editingAccount.id
        ? {
            ...editingAccount,
            terakhirLogin: tempPassword
              ? 'Password baru saja direset Owner'
              : editingAccount.terakhirLogin,
          }
        : acc
    );
    saveAccounts(updated);
    setEditingAccount(null);
    setTempPassword('');
    setCopied(false);
  };

  const confirmDeleteKasir = () => {
    if (!deleteTarget) return;
    saveAccounts(accounts.filter((acc) => acc.id !== deleteTarget.id));
    setDeleteTarget(null);
    setEditingAccount(null);
    setTempPassword('');
  };

  const filteredAccounts = accounts.filter((acc) => {
    const matchSearch =
      acc.nama.toLowerCase().includes(search.toLowerCase()) ||
      acc.username.toLowerCase().includes(search.toLowerCase()) ||
      acc.id.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'Semua' || acc.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const activeCount = accounts.filter((a) => a.status === 'Aktif').length;
  const inactiveCount = accounts.filter((a) => a.status === 'Nonaktif').length;

  return (
    <div className="space-y-6">
      {/* Header Judul */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Kelola Akun Kasir</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Atur akun akses kasir dan status aktif staf bengkel
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer self-start sm:self-auto outline-none"
        >
          <UserPlus size={17} strokeWidth={2.5} />
          <span>Tambah Akun Kasir</span>
        </button>
      </div>

      {/* 3 KARTU RINGKASAN AKUN */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#8C0000] text-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
            <Users size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-200 font-semibold">Total Akun Kasir</p>
            <p className="text-2xl font-black text-[#FFE100] mt-0.5">{accounts.length} Staf</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-green-100 text-green-700 flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Akun Aktif</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{activeCount} Kasir</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
            <XCircle size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-semibold">Akun Dinonaktifkan</p>
            <p className="text-2xl font-black text-[#260000] mt-0.5">{inactiveCount} Kasir</p>
          </div>
        </div>
      </div>

      {/* FORM TAMBAH AKUN KASIR BARU */}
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
                <ShieldCheck size={14} className="text-green-600" />
                <span>
                  Kredensial password dikelola otomatis secara terenkripsi di database
                </span>
              </p>
            </div>
            <button
              type="button"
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
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: andi.kasir"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[#8C0000] hover:bg-[#260000] text-white text-xs font-extrabold transition cursor-pointer outline-none"
            >
              Daftarkan Kasir
            </button>
          </div>
        </form>
      )}

      {/* FILTER & TABEL DAFTAR AKUN KASIR */}
      <div className="bg-white rounded-3xl shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, username, atau ID kasir"
              className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-full outline-none focus:ring-2 focus:ring-[#8C0000]/25"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['Semua', 'Aktif', 'Nonaktif'].map((st) => (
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
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                <th className="py-3 pr-3">ID & Nama Kasir</th>
                <th className="py-3 px-3">Username</th>
                <th className="py-3 px-3">Aktivitas Terakhir</th>
                <th className="py-3 px-3 text-center">Status Akses</th>
                <th className="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredAccounts.map((acc) => {
                const isActive = acc.status === 'Aktif';

                return (
                  <tr key={acc.id} className="hover:bg-gray-50/80 transition">
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#8C0000] text-[#FFE100] font-black text-xs flex items-center justify-center shrink-0">
                          {acc.nama.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-extrabold text-[#260000]">{acc.nama}</p>
                          <p className="text-[11px] font-semibold text-gray-400">{acc.id}</p>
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
                        onClick={() => handleToggleStatus(acc.id)}
                        title="Klik untuk mengubah status aktif/nonaktif"
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer outline-none ${
                          isActive
                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-green-600' : 'bg-red-600'
                          }`}
                        />
                        {acc.status}
                      </button>
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccount({ ...acc });
                            setTempPassword('');
                            setCopied(false);
                          }}
                          title="Edit profil & reset password kasir"
                          className="w-8 h-8 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(acc)}
                          title="Hapus akun kasir"
                          className="w-8 h-8 rounded-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none"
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

      {/* MODAL EDIT AKUN & RESET PASSWORD LANGSUNG DARI OWNER */}
      {editingAccount && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-visible"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 rounded-t-3xl flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Edit Akun Kasir</h3>
                <p className="text-[11px] text-[#FFE100] font-semibold">
                  {editingAccount.id} · @{editingAccount.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingAccount(null);
                  setTempPassword('');
                }}
                className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer outline-none"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Lengkap Kasir
                </label>
                <input
                  type="text"
                  required
                  value={editingAccount.nama}
                  onChange={(e) =>
                    setEditingAccount({ ...editingAccount, nama: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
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
                  <label className="block text-xs font-bold text-gray-700 mb-1">Status Akun</label>
                  <CustomSelect
                    value={editingAccount.status}
                    onChange={(val) =>
                      setEditingAccount({ ...editingAccount, status: val })
                    }
                    options={STATUS_OPTIONS}
                  />
                </div>
              </div>

              {/* RESET PASSWORD LANGSUNG OLEH OWNER */}
              <div className="p-3.5 rounded-2xl bg-[#FBF8F8] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <KeyRound size={16} className="text-[#8C0000] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[#260000]">Reset Password Kasir</p>
                      <p className="text-[11px] text-gray-500">
                        Atur ulang langsung menjadi password sementara baru
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDirectResetPassword}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-[11px] font-extrabold transition cursor-pointer shrink-0 outline-none"
                  >
                    <RefreshCw size={12} />
                    <span>{tempPassword ? 'Buat Ulang' : 'Reset Sekarang'}</span>
                  </button>
                </div>

                {tempPassword && (
                  <div className="p-3 rounded-xl bg-green-50 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold text-green-800 uppercase">
                        Password Berhasil Direset · Password Sementara:
                      </p>
                      <p className="font-mono text-sm font-black text-[#260000] mt-0.5 select-all">
                        {tempPassword}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyTempPassword}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0 outline-none"
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copied ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editingAccount)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition cursor-pointer outline-none"
                >
                  <Trash2 size={14} />
                  <span>Hapus</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAccount(null);
                      setTempPassword('');
                    }}
                    className="px-4 py-2.5 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs shadow-xs transition cursor-pointer outline-none"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS AKUN KASIR */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Akun Kasir"
        subtitle={deleteTarget ? `${deleteTarget.id} · @${deleteTarget.username}` : ''}
        message="Apakah Anda yakin ingin menghapus akun kasir berikut secara permanen?"
        itemName={deleteTarget?.nama}
        confirmLabel="Ya, Hapus Akun"
        onConfirm={confirmDeleteKasir}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}