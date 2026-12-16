import { useState, useEffect } from 'react';
import { Plus, Search, AlertTriangle, FileText, Pencil, Trash2, X } from 'lucide-react';
import {
  getSpareparts,
  addNewSparepart,
  restockSparepart,
  updateSparepart,
  deleteSparepart,
} from '../../utils/sparepartStore';
import { formatRupiah } from '../../utils/formatRupiah';
import ConfirmModal from '../../components/ConfirmModal';
import CustomSelect from '../../components/CustomSelect';

const CATEGORY_STORAGE_KEY = 'mandalika_sparepart_categories_v1';
const DEFAULT_CATEGORIES = ['Mesin', 'Rem', 'Kelistrikan', 'Oli & Cairan', 'Ban & Roda'];
const MODAL_SHADOW_STYLE = { boxShadow: '0 22px 55px rgba(0, 0, 0, 0.55)' };

export default function StokSparepart() {
  const user = JSON.parse(localStorage.getItem('user'));
  const isOwner = user?.role === 'owner';

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(() => {
    const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [showAddForm, setShowAddForm] = useState(false);

  // Form Tambah Barang Baru
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Mesin');
  const [harga, setHarga] = useState('');
  const [stok, setStok] = useState('');
  const [minStok, setMinStok] = useState('15');

  // State Modal Edit & Konfirmasi Hapus Suku Cadang
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = () => {
    const data = getSpareparts();
    setItems(data);

    // Pastikan kategori dari data barang yang sudah ada tetap terdaftar
    const savedCats = (() => {
      try {
        const raw = localStorage.getItem(CATEGORY_STORAGE_KEY);
        return raw ? JSON.parse(raw) : DEFAULT_CATEGORIES;
      } catch {
        return DEFAULT_CATEGORIES;
      }
    })();
    const merged = Array.from(
      new Set([...savedCats, ...data.map((d) => d.kategori).filter(Boolean)])
    );
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(merged));
    setCategories(merged);
  };

  useEffect(() => {
    loadData();
    window.addEventListener('spareparts-updated', loadData);
    return () => window.removeEventListener('spareparts-updated', loadData);
  }, []);

  const handleAddCategory = (newCatName) => {
    const formatted = newCatName.trim();
    if (!formatted) return;

    const existing = categories.find(
      (c) => c.toLowerCase() === formatted.toLowerCase()
    );
    if (existing) {
      setKategori(existing);
      return;
    }

    const updated = [...categories, formatted];
    setCategories(updated);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(updated));
  };

  const handleRenameCategory = (oldCatName, newCatName) => {
    const trimmedOld = (oldCatName || '').trim();
    const formattedNew = (newCatName || '').trim();
    if (!trimmedOld || !formattedNew) return;

    const existing = categories.find(
      (c) => c.toLowerCase() === formattedNew.toLowerCase()
    );
    const targetName = existing || formattedNew;

    // 1. Perbarui daftar kategori tersimpan
    const nextCategories = categories
      .map((c) => (c === trimmedOld ? targetName : c))
      .filter((c, idx, arr) => arr.indexOf(c) === idx);

    setCategories(nextCategories);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(nextCategories));

    // 2. Perbarui semua barang yang memakai nama kategori lama
    const latestParts = getSpareparts();
    latestParts.forEach((part) => {
      if (part.kategori === trimmedOld) {
        updateSparepart(part.id, { ...part, kategori: targetName });
      }
    });
    window.dispatchEvent(new Event('spareparts-updated'));

    // 3. Sinkronkan state pilihan aktif & filter
    if (kategori === trimmedOld) {
      setKategori(targetName);
    }
    if (selectedCategory === trimmedOld) {
      setSelectedCategory(targetName);
    }
    setEditingItem((prev) =>
      prev && prev.kategori === trimmedOld ? { ...prev, kategori: targetName } : prev
    );

    loadData();
  };

  const handleDeleteCategory = (catToDelete) => {
    const trimmedTarget = (catToDelete || '').trim();
    if (!trimmedTarget) return;

    // 1. Hapus kategori dari daftar tersimpan
    const nextCategories = categories.filter((c) => c !== trimmedTarget);
    const fallbackCategory = nextCategories[0] || '';

    setCategories(nextCategories);
    localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(nextCategories));

    // 2. Pindahkan barang yang masih memakai kategori terhapus ke kategori pengganti
    const latestParts = getSpareparts();
    let hasPartChanges = false;
    latestParts.forEach((part) => {
      if (part.kategori === trimmedTarget) {
        updateSparepart(part.id, { ...part, kategori: fallbackCategory });
        hasPartChanges = true;
      }
    });
    if (hasPartChanges) {
      window.dispatchEvent(new Event('spareparts-updated'));
    }

    // 3. Sinkronkan pilihan aktif & filter tab
    if (kategori === trimmedTarget) {
      setKategori(fallbackCategory);
    }
    if (selectedCategory === trimmedTarget) {
      setSelectedCategory('Semua');
    }
    setEditingItem((prev) =>
      prev && prev.kategori === trimmedTarget ? { ...prev, kategori: fallbackCategory } : prev
    );

    loadData();
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!nama || !harga || !stok) return;
    addNewSparepart({ nama, kategori, harga, stok, minStok });
    setNama('');
    setHarga('');
    setStok('');
    setShowAddForm(false);
    loadData();
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingItem || !editingItem.nama) return;
    updateSparepart(editingItem.id, editingItem);
    setEditingItem(null);
    loadData();
  };

  const confirmDeleteSparepart = () => {
    if (!deleteTarget) return;
    deleteSparepart(deleteTarget.id);
    setDeleteTarget(null);
    setEditingItem(null);
    loadData();
  };

  const handleQuickRestock = (id, qty) => {
    restockSparepart(id, qty);
    loadData();
  };

  const getStockStatus = (item) => {
    const currentStock = Number(item.stok) || 0;
    const minStock = Math.max(1, Number(item.minStok) || 1);
    const ratio = currentStock / minStock;

    if (currentStock <= 5 || ratio <= 0.25) {
      return {
        label: 'Kritis',
        badge: 'bg-red-100 text-red-700',
        bar: 'bg-red-600',
        rowBg: 'bg-red-50/40',
        dot: 'bg-red-500',
      };
    }
    if (currentStock <= minStock) {
      return {
        label: 'Menipis',
        badge: 'bg-amber-100 text-amber-800',
        bar: 'bg-amber-500',
        rowBg: '',
        dot: 'bg-[#FFE100]',
      };
    }
    return {
      label: 'Aman',
      badge: 'bg-green-100 text-green-700',
      bar: 'bg-green-500',
      rowBg: '',
      dot: 'bg-green-500',
    };
  };

  const filteredItems = items.filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(search.toLowerCase()) ||
      item.kode.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'Semua' || item.kategori === selectedCategory;
    return matchSearch && matchCat;
  });

  const lowStockItems = items.filter(
    (item) => (Number(item.stok) || 0) <= Math.max(1, Number(item.minStok) || 1)
  );
  const totalRestockNeeded = lowStockItems.reduce(
    (sum, item) =>
      sum + Math.max(0, (Number(item.minStok) || 0) - (Number(item.stok) || 0)),
    0
  );

  const filterTabs = ['Semua', ...categories];

  return (
    <div className="space-y-5">
      {/* Header Judul */}
      <div>
        <h2 className="text-2xl font-extrabold text-[#260000]">Suku Cadang</h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
          Kelola stok dan pantau item yang perlu direstok
        </p>
      </div>

      {/* Bar Pencarian, Filter Kategori & Tombol Tambah */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama suku cadang"
              className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm bg-white border border-gray-200 rounded-full focus:border-[#8C0000] outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer outline-none ${
                  selectedCategory === cat
                    ? 'bg-[#260000] text-white'
                    : 'bg-white text-[#260000] border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {isOwner && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm shadow-xs transition cursor-pointer shrink-0 self-start xl:self-auto outline-none"
          >
            <Plus size={17} strokeWidth={2.5} />
            Tambah Suku Cadang
          </button>
        )}
      </div>

      {/* Form Tambah Suku Cadang Baru (Owner) */}
      {isOwner && showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-5 rounded-3xl shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#260000] text-sm sm:text-base">
              Tambah Suku Cadang Baru ke Gudang
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 cursor-pointer outline-none"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Nama Suku Cadang *
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Busi Iridium"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
              <CustomSelect
                value={kategori}
                onChange={setKategori}
                options={categories}
                onAddNew={handleAddCategory}
                onRenameOption={handleRenameCategory}
                onDeleteOption={handleDeleteCategory}
                addNewLabel="Tambah Kategori Baru"
                addNewPlaceholder="Contoh: Aksesoris"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Harga Jual (Rp) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                placeholder="30000"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Stok Awal *</label>
              <input
                type="number"
                required
                min={0}
                value={stok}
                onChange={(e) => setStok(e.target.value)}
                placeholder="10"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-gray-600">Batas Min. Reminder:</label>
              <input
                type="number"
                min={1}
                value={minStok}
                onChange={(e) => setMinStok(e.target.value)}
                className="w-20 px-3 py-1.5 text-xs font-bold bg-[#FBF8F8] rounded-xl text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-full text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#8C0000] text-white text-xs font-extrabold hover:bg-[#260000] transition cursor-pointer outline-none"
              >
                Simpan Barang
              </button>
            </div>
          </div>
        </form>
      )}

      {/* LAYOUT 2 KOLOM: TABEL DAFTAR SUKU CADANG + PANEL REMINDER RESTOK */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI: Daftar Suku Cadang */}
        <div className="lg:col-span-8 bg-white rounded-3xl shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-extrabold text-[#260000]">Daftar Suku Cadang</h3>
            <span className="text-xs font-bold text-[#8C0000] text-right">
              {items.length} item • {lowStockItems.length} perlu restok
            </span>
          </div>

          {/* Tampilan Kartu Ringkas di Mobile (< md) agar tidak perlu geser kanan-kiri */}
          <div className="md:hidden space-y-3">
            {filteredItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400 font-semibold rounded-2xl bg-[#FBF8F8]">
                Belum ada data suku cadang.
              </div>
            ) : (
              filteredItems.map((item) => {
                const st = getStockStatus(item);
                const pct = Math.min(
                  100,
                  Math.round(((Number(item.stok) || 0) / Math.max(1, Number(item.minStok) || 1)) * 100)
                );

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border border-gray-100 p-3.5 space-y-2.5 ${st.rowBg}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#260000] leading-snug">
                          {item.nama}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">{item.kategori || '-'}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-sm font-black text-[#260000]">
                        {formatRupiah(item.harga)}
                      </span>

                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden shrink-0">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${st.bar}`}
                          />
                        </div>
                        <span className="text-xs font-bold text-[#260000] whitespace-nowrap">
                          {item.stok} pcs
                        </span>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100/80">
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...item })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white text-xs font-bold transition cursor-pointer outline-none"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickRestock(item.id, 1)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-xs font-extrabold transition cursor-pointer outline-none"
                        >
                          <span>+1 Stok</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Tampilan Tabel di Tablet & Desktop (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="text-[11px] font-bold text-gray-400 uppercase border-b border-gray-100">
                  <th className="py-3 pr-3">Nama</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Harga</th>
                  <th className="py-3 px-3">Stok</th>
                  <th className="py-3 px-3">Status</th>
                  {isOwner && <th className="py-3 pl-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isOwner ? 6 : 5}
                      className="py-10 text-center text-xs text-gray-400 font-semibold"
                    >
                      Belum ada data suku cadang.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const st = getStockStatus(item);
                    const pct = Math.min(
                      100,
                      Math.round(((Number(item.stok) || 0) / Math.max(1, Number(item.minStok) || 1)) * 100)
                    );

                    return (
                      <tr key={item.id} className={`${st.rowBg} hover:bg-gray-50/80 transition`}>
                        <td className="py-3.5 pr-3 font-bold text-[#260000]">{item.nama}</td>
                        <td className="py-3.5 px-3 text-xs text-gray-500">{item.kategori || '-'}</td>
                        <td className="py-3.5 px-3 font-extrabold text-[#260000]">
                          {formatRupiah(item.harga)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden shrink-0">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full rounded-full ${st.bar}`}
                              />
                            </div>
                            <span className="font-bold text-xs text-[#260000] whitespace-nowrap">
                              {item.stok} pcs
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold ${st.badge}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        {isOwner && (
                          <td className="py-3.5 pl-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingItem({ ...item })}
                                title="Edit detail suku cadang"
                                className="w-7 h-7 rounded-full bg-gray-100 hover:bg-[#260000] text-gray-700 hover:text-white inline-flex items-center justify-center transition cursor-pointer outline-none"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickRestock(item.id, 1)}
                                title="Tambah +1 stok"
                                className="w-7 h-7 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-black inline-flex items-center justify-center transition cursor-pointer outline-none"
                              >
                                +
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* KOLOM KANAN: PANEL REMINDER RESTOK MERAH MARUN */}
        <div className="lg:col-span-4 bg-[#8C0000] text-white rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFE100] text-[#8C0000] flex items-center justify-center shrink-0">
              <AlertTriangle size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#FFE100]">Reminder Restok</h3>
              <p className="text-xs text-gray-200">{lowStockItems.length} item stok menipis</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {lowStockItems.length === 0 ? (
              <div className="bg-[#260000]/40 rounded-2xl p-4 text-xs text-center text-gray-200">
                Semua stok suku cadang dalam kondisi aman.
              </div>
            ) : (
              lowStockItems.map((item) => {
                const st = getStockStatus(item);
                const needed = Math.max(
                  1,
                  (Number(item.minStok) || 0) - (Number(item.stok) || 0)
                );

                return (
                  <div
                    key={item.id}
                    className="bg-[#260000]/45 rounded-2xl px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {item.nama}
                        </p>
                        <p className="text-[11px] text-gray-300">
                          Sisa {item.stok} • min {item.minStok}
                        </p>
                      </div>
                    </div>

                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => handleQuickRestock(item.id, needed)}
                        title="Klik untuk langsung restock"
                        className="px-3 py-1.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs shrink-0 transition cursor-pointer outline-none"
                      >
                        +{needed} pcs
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-white/15 text-[#FFE100] font-bold text-[11px] shrink-0">
                        +{needed} pcs
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-2 border-t border-white/15 space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-gray-200">Total kebutuhan restok</span>
              <span className="font-extrabold text-[#FFE100]">{totalRestockNeeded} pcs</span>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-3 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer outline-none"
            >
              <FileText size={16} />
              <span>Buat Daftar Restok</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL EDIT SUKU CADANG (KHUSUS OWNER) */}
      {isOwner && editingItem && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            style={MODAL_SHADOW_STYLE}
            className="w-full max-w-md rounded-3xl bg-[#8C0000] overflow-hidden outline-none"
          >
            <div className="bg-[#8C0000] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Edit Suku Cadang</h3>
                <p className="text-[11px] text-[#FFE100] font-semibold">{editingItem.kode}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-full bg-white text-[#8C0000] hover:bg-[#FFE100] hover:text-[#260000] transition cursor-pointer outline-none"
              >
                <X size={16} />
              </button>
            </div>

            <div className="bg-white p-5 space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Suku Cadang
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.nama}
                  onChange={(e) => setEditingItem({ ...editingItem, nama: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
                  <CustomSelect
                    value={editingItem.kategori}
                    onChange={(val) => setEditingItem({ ...editingItem, kategori: val })}
                    options={categories}
                    onAddNew={handleAddCategory}
                    onRenameOption={handleRenameCategory}
                    onDeleteOption={handleDeleteCategory}
                    addNewLabel="Tambah Kategori Baru"
                    addNewPlaceholder="Contoh: Aksesoris"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Harga Jual (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingItem.harga}
                    onChange={(e) => setEditingItem({ ...editingItem, harga: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Jumlah Stok Saat Ini
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingItem.stok}
                    onChange={(e) => setEditingItem({ ...editingItem, stok: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Batas Min. Reminder
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editingItem.minStok}
                    onChange={(e) => setEditingItem({ ...editingItem, minStok: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FBF8F8] rounded-xl font-bold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editingItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition cursor-pointer outline-none"
                >
                  <Trash2 size={15} />
                  <span>Hapus</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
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

      {/* MODAL KONFIRMASI HAPUS SUKU CADANG */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Suku Cadang"
        subtitle={deleteTarget ? `${deleteTarget.kode} · ${deleteTarget.kategori}` : ''}
        message="Apakah Anda yakin ingin menghapus suku cadang berikut dari daftar gudang?"
        itemName={deleteTarget?.nama}
        confirmLabel="Ya, Hapus Barang"
        onConfirm={confirmDeleteSparepart}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}