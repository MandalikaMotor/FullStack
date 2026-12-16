import { useState, useEffect } from 'react';
import {
  getWorkshopSettings,
  updateWorkshopSettings,
} from '../../services/settingsService';
import {
  Store,
  ShieldCheck,
  Receipt,
  Bell,
  Database,
  CheckCircle2,
  RotateCcw,
  Download,
  Upload,
} from 'lucide-react';

const INITIAL_SETTINGS = {
  profile: {
    namaBengkel: 'Mandalika Motor',
    noWhatsapp: '0812-xxxx-xxxx',
    alamat: 'Lombok Tengah, NTB',
    jamOperasional: '08.00 – 16.00 WITA',
  },
  cashierRules: {
    maxDiscount: 10,
    allowEditServicePrice: false,
    requireOwnerVoid: true,
    showNotaQr: true,
  },
  receipt: {
    headerTitle: 'Mandalika Motor',
    footerNote: 'Terima kasih telah mempercayakan perawatan kendaraan Anda.',
    showMechanicName: true,
    showPlateNumber: true,
    paperWidth: '80mm',
  },
  notifications: {
    lowStockAlert: true,
    lowStockThreshold: 5,
    newOrderAlert: true,
    dailySummaryEmail: true,
  },
  backup: {
    autoBackup: true,
    frequency: 'Harian (22.00 WITA)',
    lastBackup: '4 Desember 2026, 22.00 WITA',
  },
};

const TABS = [
  { id: 'profile', label: 'Profil Bengkel', icon: Store },
  { id: 'cashier', label: 'Aturan Kasir', icon: ShieldCheck },
  { id: 'receipt', label: 'Nota & Struk', icon: Receipt },
  { id: 'notifications', label: 'Notifikasi', icon: Bell },
  { id: 'backup', label: 'Cadangan Data', icon: Database },
];

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer outline-none ${
        checked ? 'bg-emerald-500' : 'bg-gray-200'
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function Pengaturan() {
  const [activeTab, setActiveTab] = useState('profile');
  const [savedSettings, setSavedSettings] = useState(INITIAL_SETTINGS);
  const [draft, setDraft] = useState(INITIAL_SETTINGS);
  const [statusBanner, setStatusBanner] = useState('');
const [profileReady, setProfileReady] = useState(false);
const [saving, setSaving] = useState(false);

useEffect(() => {
  const loadProfile = async () => {
    try {
      const data = await getWorkshopSettings();

      const profile = {
        namaBengkel: data.workshop_name ?? '',
        noWhatsapp: data.whatsapp ?? '',
        alamat: data.address ?? '',
        jamOperasional: data.operating_hours ?? '',
      };

      setSavedSettings((prev) => ({ ...prev, profile }));
      setDraft((prev) => ({ ...prev, profile }));
      setProfileReady(true);
    } catch (error) {
      console.error('Gagal mengambil profil bengkel:', error);
      setStatusBanner('Gagal memuat profil bengkel.');
    }
  };

  loadProfile();
}, []);

  const showToast = (msg) => {
    setStatusBanner(msg);
    setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

 const handleSave = async () => {
  if (saving) return;

  if (activeTab !== 'profile') {
    showToast('Pengaturan ini belum terhubung ke database.');
    return;
  }

  if (!profileReady) {
    showToast('Profil bengkel belum berhasil dimuat.');
    return;
  }

  try {
    setSaving(true);

    const data = await updateWorkshopSettings(draft.profile);

    const profile = {
      namaBengkel: data.workshop_name ?? '',
      noWhatsapp: data.whatsapp ?? '',
      alamat: data.address ?? '',
      jamOperasional: data.operating_hours ?? '',
    };

    setSavedSettings((prev) => ({ ...prev, profile }));
    setDraft((prev) => ({ ...prev, profile }));

    showToast('Profil bengkel berhasil disimpan.');
  } catch (error) {
    console.error('Gagal menyimpan profil bengkel:', error);
    showToast('Gagal menyimpan profil bengkel.');
  } finally {
    setSaving(false);
  }
};

  const handleCancel = () => {
    setDraft(savedSettings);
    showToast('Perubahan dibatalkan, dikembalikan ke pengaturan tersimpan.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(savedSettings, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mandalika-motor-pengaturan.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Cadangan konfigurasi JSON berhasil diunduh.');
  };

  return (
    <div className="space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-[#260000]">Pengaturan</h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Profil bengkel, aturan kasir, nota &amp; struk, notifikasi, serta cadangan data
          </p>
        </div>

        {statusBanner && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>{statusBanner}</span>
          </div>
        )}
      </div>

      {/* Layout 2 Kolom: Navigasi Tab Kiri & Konten Kanan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar Tab */}
        <div className="lg:col-span-3 bg-white rounded-2xl p-3 border border-gray-100 shadow-xs space-y-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-xs sm:text-sm font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#FFE100] text-[#260000] font-extrabold shadow-2xs'
                    : 'text-gray-600 hover:bg-[#FAF6F5] hover:text-[#260000]'
                }`}
              >
                <Icon
                  size={17}
                  className={isActive ? 'text-[#260000]' : 'text-[#8C0000]'}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Panel Isi Tab + Tombol Aksi Bawah */}
        <div className="lg:col-span-9 space-y-5">
          {/* TAB 1: PROFIL BENGKEL */}
          {activeTab === 'profile' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-[#260000]">Profil Bengkel</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Informasi identitas bengkel yang tampil pada sistem dan dokumen
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Nama bengkel</label>
                  <input
                    type="text"
                    value={draft.profile.namaBengkel}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        profile: { ...d.profile, namaBengkel: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">No. WhatsApp</label>
                  <input
                    type="text"
                    value={draft.profile.noWhatsapp}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        profile: { ...d.profile, noWhatsapp: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Alamat</label>
                  <input
                    type="text"
                    value={draft.profile.alamat}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        profile: { ...d.profile, alamat: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Jam operasional</label>
                  <input
                    type="text"
                    value={draft.profile.jamOperasional}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        profile: { ...d.profile, jamOperasional: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ATURAN KASIR */}
          {activeTab === 'cashier' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-[#260000]">Aturan Kasir</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Batasan diskon, perubahan harga, dan otorisasi transaksi di kasir
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-1">
                <div className="md:col-span-6 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#260000]">Batas diskon maksimal kasir</span>
                    <span className="text-sm font-black text-[#260000]">
                      {draft.cashierRules.maxDiscount}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={draft.cashierRules.maxDiscount}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        cashierRules: {
                          ...d.cashierRules,
                          maxDiscount: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#FFE100] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-400 font-semibold">
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                  </div>
                </div>

                <div className="md:col-span-6 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#260000]">
                      Kasir boleh ubah harga servis
                    </span>
                    <ToggleSwitch
                      checked={draft.cashierRules.allowEditServicePrice}
                      label="Kasir boleh ubah harga servis"
                      onChange={(val) =>
                        setDraft((d) => ({
                          ...d,
                          cashierRules: { ...d.cashierRules, allowEditServicePrice: val },
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#260000]">
                      Void / refund wajib persetujuan Owner
                    </span>
                    <ToggleSwitch
                      checked={draft.cashierRules.requireOwnerVoid}
                      label="Void / refund wajib persetujuan Owner"
                      onChange={(val) =>
                        setDraft((d) => ({
                          ...d,
                          cashierRules: { ...d.cashierRules, requireOwnerVoid: val },
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#260000]">
                      Tampilkan QR verifikasi di nota
                    </span>
                    <ToggleSwitch
                      checked={draft.cashierRules.showNotaQr}
                      label="Tampilkan QR verifikasi di nota"
                      onChange={(val) =>
                        setDraft((d) => ({
                          ...d,
                          cashierRules: { ...d.cashierRules, showNotaQr: val },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: NOTA & STRUK */}
          {activeTab === 'receipt' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-[#260000]">Nota &amp; Struk</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Atur format kertas, kepala struk, catatan kaki, dan informasi kendaraan
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Judul kepala struk</label>
                  <input
                    type="text"
                    value={draft.receipt.headerTitle}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        receipt: { ...d.receipt, headerTitle: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Ukuran kertas cetak</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['58mm', '80mm'].map((widthOpt) => (
                      <button
                        key={widthOpt}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            receipt: { ...d.receipt, paperWidth: widthOpt },
                          }))
                        }
                        className={`py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                          draft.receipt.paperWidth === widthOpt
                            ? 'bg-[#8C0000] text-[#FFE100]'
                            : 'bg-[#F9F6F6] text-[#260000] hover:bg-gray-100'
                        }`}
                      >
                        Thermal {widthOpt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">Catatan kaki struk</label>
                  <input
                    type="text"
                    value={draft.receipt.footerNote}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        receipt: { ...d.receipt, footerNote: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F9F6F6] border border-gray-200/80 text-xs sm:text-sm font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF6F5]">
                  <span className="font-bold text-[#260000]">Tampilkan nama mekanik</span>
                  <ToggleSwitch
                    checked={draft.receipt.showMechanicName}
                    label="Tampilkan nama mekanik"
                    onChange={(val) =>
                      setDraft((d) => ({
                        ...d,
                        receipt: { ...d.receipt, showMechanicName: val },
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF6F5]">
                  <span className="font-bold text-[#260000]">Tampilkan nomor polisi motor</span>
                  <ToggleSwitch
                    checked={draft.receipt.showPlateNumber}
                    label="Tampilkan nomor polisi motor"
                    onChange={(val) =>
                      setDraft((d) => ({
                        ...d,
                        receipt: { ...d.receipt, showPlateNumber: val },
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: NOTIFIKASI */}
          {activeTab === 'notifications' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-[#260000]">Notifikasi</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Peringatan stok menipis, transaksi masuk, dan rekap harian
                </p>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF6F5]">
                  <div>
                    <p className="font-extrabold text-[#260000] text-sm">
                      Peringatan stok menipis
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Beri tanda peringatan saat jumlah unit suku cadang di bawah batas aman
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-gray-200">
                      <span className="text-[11px] text-gray-500 font-semibold">Batas:</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={draft.notifications.lowStockThreshold}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            notifications: {
                              ...d.notifications,
                              lowStockThreshold: Math.max(1, Number(e.target.value)),
                            },
                          }))
                        }
                        className="w-12 text-xs font-black text-[#8C0000] text-right outline-none"
                      />
                      <span className="text-[11px] text-gray-500 font-semibold">unit</span>
                    </div>
                    <ToggleSwitch
                      checked={draft.notifications.lowStockAlert}
                      label="Peringatan stok menipis"
                      onChange={(val) =>
                        setDraft((d) => ({
                          ...d,
                          notifications: { ...d.notifications, lowStockAlert: val },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF6F5]">
                  <div>
                    <p className="font-extrabold text-[#260000] text-sm">
                      Notifikasi transaksi baru
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Tampilkan badge notifikasi saat kasir menyelesaikan transaksi baru
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.notifications.newOrderAlert}
                    label="Notifikasi transaksi baru"
                    onChange={(val) =>
                      setDraft((d) => ({
                        ...d,
                        notifications: { ...d.notifications, newOrderAlert: val },
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF6F5]">
                  <div>
                    <p className="font-extrabold text-[#260000] text-sm">
                      Ringkasan omzet tutup shift
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Kirim rekap pendapatan harian otomatis setelah jam operasional berakhir
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.notifications.dailySummaryEmail}
                    label="Ringkasan omzet tutup shift"
                    onChange={(val) =>
                      setDraft((d) => ({
                        ...d,
                        notifications: { ...d.notifications, dailySummaryEmail: val },
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CADANGAN DATA */}
          {activeTab === 'backup' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-100 shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-[#260000]">Cadangan Data</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Kelola pencadangan otomatis dan unduh salinan data konfigurasi bengkel
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF6F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-[#260000]">
                    Cadangan otomatis terjadwal
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Jadwal: {draft.backup.frequency} · Terakhir: {draft.backup.lastBackup}
                  </p>
                </div>
                <ToggleSwitch
                  checked={draft.backup.autoBackup}
                  label="Cadangan otomatis terjadwal"
                  onChange={(val) =>
                    setDraft((d) => ({
                      ...d,
                      backup: { ...d.backup, autoBackup: val },
                    }))
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8C0000] hover:bg-[#6f0000] text-white text-xs sm:text-sm font-extrabold transition cursor-pointer"
                >
                  <Download size={16} />
                  <span>Unduh Cadangan (.JSON)</span>
                </button>

                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F9F6F6] hover:bg-gray-100 border border-gray-200 text-[#260000] text-xs sm:text-sm font-bold transition cursor-pointer">
                  <Upload size={16} className="text-[#8C0000]" />
                  <span>Pulihkan Berkas</span>
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const parsed = JSON.parse(String(reader.result));
                          const merged = {
                            ...INITIAL_SETTINGS,
                            ...parsed,
                            profile: { ...INITIAL_SETTINGS.profile, ...parsed.profile },
                            cashierRules: {
                              ...INITIAL_SETTINGS.cashierRules,
                              ...parsed.cashierRules,
                            },
                            receipt: { ...INITIAL_SETTINGS.receipt, ...parsed.receipt },
                            notifications: {
                              ...INITIAL_SETTINGS.notifications,
                              ...parsed.notifications,
                            },
                            backup: { ...INITIAL_SETTINGS.backup, ...parsed.backup },
                          };
                          setDraft(merged);
                          setSavedSettings(merged);
                          showToast(`Berkas "${file.name}" berhasil dipulihkan.`);
                        } catch {
                          showToast('Format berkas JSON tidak valid.');
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Tombol Batal & Simpan Perubahan (Sesuai Gaya Figma) */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white hover:bg-gray-50 border border-red-200 text-[#8C0000] text-xs sm:text-sm font-extrabold transition cursor-pointer"
            >
              <RotateCcw size={15} />
              <span>Batal</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer"
            >
              <CheckCircle2 size={16} />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}