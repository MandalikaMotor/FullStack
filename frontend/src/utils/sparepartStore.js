import api from '../services/api';

const STORAGE_KEY = 'mandalika_spareparts_v2';

function toSafeNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeSparepart(item) {
  if (!item || typeof item !== 'object') return null;
  return {
    ...item,
    id: String(item.id ?? ''),
    kode: String(item.kode ?? ''),
    nama: String(item.nama ?? '').trim(),
    kategori: String(item.kategori ?? 'Mesin').trim() || 'Mesin',
    harga: Math.max(0, toSafeNumber(item.harga, 0)),
    hargaBeli: Math.max(0, toSafeNumber(item.hargaBeli, 0)),
    stok: Math.max(0, toSafeNumber(item.stok, 0)),
    stokReserved: Math.max(0, toSafeNumber(item.stokReserved, 0)),
    minStok: Math.max(1, toSafeNumber(item.minStok, 10)),
  };
}

export function getSpareparts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeSparepart).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveSpareparts(items) {
  const normalized = Array.isArray(items)
    ? items.map(normalizeSparepart).filter(Boolean)
    : [];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('spareparts-updated'));
  }
}

export function addNewSparepart({ nama, kode, kategori = 'Mesin', harga, stok, minStok = 10 }) {
  const current = getSpareparts();
  const cleanName = String(nama ?? '').trim();
  const newItem = normalizeSparepart({
    id: `SP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    kode: String(kode ?? '').trim() || `PRT-${Math.floor(100 + Math.random() * 900)}`,
    nama: cleanName,
    kategori,
    harga,
    stok,
    minStok,
  });
  saveSpareparts([newItem, ...current]);
  return newItem;
}

export function restockSparepart(id, tambahanStok) {
  const delta = toSafeNumber(tambahanStok, 0);
  if (delta <= 0) return;

  const current = getSpareparts();
  const updated = current.map((item) =>
    item.id === String(id)
      ? { ...item, stok: Math.max(0, item.stok + delta) }
      : item
  );
  saveSpareparts(updated);
}

export function deductSparepartsStock(purchasedItems = []) {
  if (!Array.isArray(purchasedItems) || purchasedItems.length === 0) return;

  const current = getSpareparts();
  const updated = current.map((item) => {
    const bought = purchasedItems.find(
      (p) =>
        String(p?.id ?? '') === item.id ||
        (p?.kode && String(p.kode) === item.kode)
    );
    if (!bought) return item;
    const qty = Math.max(0, toSafeNumber(bought.qty ?? bought.jumlah, 0));
    return { ...item, stok: Math.max(0, item.stok - qty) };
  });
  saveSpareparts(updated);
}

export function updateSparepart(id, updatedFields = {}) {
  const current = getSpareparts();
  const updated = current.map((item) => {
    if (item.id !== String(id)) return item;
    return normalizeSparepart({
      ...item,
      ...updatedFields,
      id: item.id,
      harga: updatedFields.harga ?? item.harga,
      stok: updatedFields.stok ?? item.stok,
      minStok: updatedFields.minStok ?? item.minStok,
    });
  });
  saveSpareparts(updated);
}

export function deleteSparepart(id) {
  const current = getSpareparts();
  const updated = current.filter((item) => item.id !== String(id));
  saveSpareparts(updated);
}

export async function fetchSparepartsFromApi() {
  const response = await api.get('/spare-parts');
  const rows = Array.isArray(response.data?.data) ? response.data.data : [];
  const normalized = rows.map(normalizeSparepart).filter(Boolean);
  saveSpareparts(normalized);
  return normalized;
}

export async function createSparepartApi(payload) {
  const response = await api.post('/spare-parts', {
    nama: String(payload.nama ?? '').trim(),
    kategori: String(payload.kategori ?? 'Mesin').trim() || 'Mesin',
    hargaBeli: Math.max(0, toSafeNumber(payload.hargaBeli, 0)),
    harga: Math.max(0, toSafeNumber(payload.harga, 0)),
    stok: Math.max(0, parseInt(payload.stok, 10) || 0),
    minStok: Math.max(0, parseInt(payload.minStok, 10) || 0),
  });
  const created = normalizeSparepart(response.data?.data);
  if (created) {
    const current = getSpareparts();
    saveSpareparts([created, ...current.filter((item) => item.id !== created.id)]);
  }
  return created;
}

export async function updateSparepartApi(id, payload) {
  const response = await api.put(`/spare-parts/${id}`, {
    nama: String(payload.nama ?? '').trim(),
    kategori: String(payload.kategori ?? 'Mesin').trim() || 'Mesin',
    hargaBeli: Math.max(0, toSafeNumber(payload.hargaBeli, 0)),
    harga: Math.max(0, toSafeNumber(payload.harga, 0)),
    stok: Math.max(0, parseInt(payload.stok, 10) || 0),
    minStok: Math.max(0, parseInt(payload.minStok, 10) || 0),
  });
  const updatedItem = normalizeSparepart(response.data?.data);
  if (updatedItem) {
    const current = getSpareparts();
    saveSpareparts(
      current.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  }
  return updatedItem;
}

export async function restockSparepartApi(id, qty) {
  const response = await api.patch(`/spare-parts/${id}/restock`, {
    qty: Math.max(1, parseInt(qty, 10) || 1),
  });
  const updatedItem = normalizeSparepart(response.data?.data);
  if (updatedItem) {
    const current = getSpareparts();
    saveSpareparts(
      current.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  }
  return updatedItem;
}

export async function deleteSparepartApi(id) {
  await api.delete(`/spare-parts/${id}`);
  deleteSparepart(id);
}

export async function renameSparepartCategoryApi(oldCategory, newCategory) {
  const response = await api.patch('/spare-parts/category', {
    oldCategory,
    newCategory,
  });
  const current = getSpareparts();
  const updated = current.map((item) =>
    item.kategori === oldCategory ? { ...item, kategori: newCategory } : item
  );
  saveSpareparts(updated);
  return response.data;
}