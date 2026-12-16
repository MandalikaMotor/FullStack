// Aturan asosiasi Market Basket Analysis (Mandalika Motor)
// Diisi dari response JSON endpoint API AI/BE saat integrasi backend aktif.
export const MARKET_BASKET_RULES = [];

/**
 * Menghasilkan daftar rekomendasi suku cadang berdasarkan item yang ada di keranjang nota.
 * Otomatis menyaring barang yang stoknya > 0 dan belum masuk di nota.
 */
export function getMarketBasketRecommendations(
  cartItems = [],
  availableSpareparts = [],
  limit = 4,
  rules = MARKET_BASKET_RULES
) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return [];
  if (!Array.isArray(availableSpareparts) || availableSpareparts.length === 0) return [];
  if (!Array.isArray(rules) || rules.length === 0) return [];

  const cartPartIds = new Set(
    cartItems.filter((item) => item.type === 'part').map((item) => item.id)
  );
  const cartNamesLower = cartItems.map((item) => (item.nama || '').toLowerCase());

  const scoredMap = new Map();

  cartNamesLower.forEach((cartName, cartIdx) => {
    const sourceItemName = cartItems[cartIdx]?.nama || '';

    rules.forEach((rule) => {
      const isTriggered = rule.triggers?.some((kw) => cartName.includes(kw));
      if (!isTriggered) return;

      rule.recommendations?.forEach((rec) => {
        availableSpareparts.forEach((part) => {
          if ((part.stok ?? 0) <= 0) return;
          if (cartPartIds.has(part.id)) return;

          const partNameLower = (part.nama || '').toLowerCase();
          const matchedPart = rec.keywords?.some((kw) => partNameLower.includes(kw));
          if (!matchedPart) return;

          const existing = scoredMap.get(part.id);
          if (!existing || rec.lift > existing.lift) {
            scoredMap.set(part.id, {
              part,
              basedOn: sourceItemName,
              reason: rec.reason,
              confidence: rec.confidence,
              lift: rec.lift,
            });
          }
        });
      });
    });
  });

  return Array.from(scoredMap.values())
    .sort((a, b) => b.lift - a.lift)
    .slice(0, limit);
}
