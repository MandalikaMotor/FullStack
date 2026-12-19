const STORAGE_KEY = 'mandalika_spareparts_v2';

export function getSpareparts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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