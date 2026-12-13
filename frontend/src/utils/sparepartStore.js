const STORAGE_KEY = 'mandalika_spareparts_v2';

const INITIAL_SPAREPARTS = [
  { id: 'SP-001', kode: 'KMP-VRO', nama: 'Kampas rem depan Vario', kategori: 'Rem', harga: 65000, stok: 3, minStok: 20 },
  { id: 'SP-002', kode: 'BSI-NGK', nama: 'Busi NGK CPR9EA', kategori: 'Kelistrikan', harga: 30000, stok: 5, minStok: 30 },
  { id: 'SP-003', kode: 'FLT-UBT', nama: 'Filter udara Beat', kategori: 'Mesin', harga: 45000, stok: 2, minStok: 15 },
  { id: 'SP-004', kode: 'OLI-MPX2', nama: 'Oli MPX2 0.8 L', kategori: 'Oli & Cairan', harga: 58000, stok: 6, minStok: 40 },
  { id: 'SP-005', kode: 'RNT-SUP', nama: 'Rantai set Supra', kategori: 'Mesin', harga: 185000, stok: 8, minStok: 15 },
  { id: 'SP-006', kode: 'AKI-GS12', nama: 'Aki GS 12V', kategori: 'Kelistrikan', harga: 320000, stok: 14, minStok: 10 },
  { id: 'SP-007', kode: 'BAN-8090', nama: 'Ban luar 80/90-14', kategori: 'Ban & Roda', harga: 215000, stok: 18, minStok: 10 },
  { id: 'SP-008', kode: 'KMP-KPL', nama: 'Kampas kopling', kategori: 'Mesin', harga: 95000, stok: 9, minStok: 20 },
  { id: 'SP-009', kode: 'LMP-LED', nama: 'Lampu depan LED', kategori: 'Kelistrikan', harga: 75000, stok: 22, minStok: 15 },
  { id: 'SP-010', kode: 'OLI-GRD', nama: 'Oli gardan', kategori: 'Oli & Cairan', harga: 20000, stok: 30, minStok: 20 },
];

export function getSpareparts() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SPAREPARTS));
    return INITIAL_SPAREPARTS;
  }
  return JSON.parse(saved);
}

export function saveSpareparts(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('spareparts-updated'));
}

export function addNewSparepart({ nama, kode, kategori = 'Mesin', harga, stok, minStok = 10 }) {
  const current = getSpareparts();
  const newItem = {
    id: `SP-${Date.now()}`,
    kode: kode || `PRT-${Math.floor(100 + Math.random() * 900)}`,
    nama,
    kategori,
    harga: Number(harga),
    stok: Number(stok),
    minStok: Number(minStok),
  };
  saveSpareparts([newItem, ...current]);
  return newItem;
}

export function restockSparepart(id, tambahanStok) {
  const current = getSpareparts();
  const updated = current.map((item) =>
    item.id === id ? { ...item, stok: item.stok + Number(tambahanStok) } : item
  );
  saveSpareparts(updated);
}

export function deductSparepartsStock(purchasedItems) {
  const current = getSpareparts();
  const updated = current.map((item) => {
    const bought = purchasedItems.find((p) => p.id === item.id);
    if (!bought) return item;
    return { ...item, stok: Math.max(0, item.stok - bought.qty) };
  });
  saveSpareparts(updated);
}

export function updateSparepart(id, updatedFields) {
  const current = getSpareparts();
  const updated = current.map((item) =>
    item.id === id
      ? {
          ...item,
          ...updatedFields,
          harga: Number(updatedFields.harga),
          stok: Number(updatedFields.stok),
          minStok: Number(updatedFields.minStok),
        }
      : item
  );
  saveSpareparts(updated);
}

export function deleteSparepart(id) {
  const current = getSpareparts();
  const updated = current.filter((item) => item.id !== id);
  saveSpareparts(updated);
}