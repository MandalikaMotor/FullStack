
const {
  checkMarketBasketHealth,
  getMarketBasketRecommendations,
  getMarketBasketRules,
  explainMarketBasketRules
} = require('../services/marketBasketService');

// Mengecek koneksi AI Market Basket
const checkHealth = async (req, res) => {
  try {
    const result = await checkMarketBasketHealth();

    return res.status(200).json({
      success: true,
      message: 'AI Market Basket tersedia',
      data: result
    });
  } catch (error) {
    console.error('Market Basket Health Error:', error.message);

    return res.status(503).json({
      success: false,
      message: 'AI Market Basket tidak tersedia'
    });
  }
};

// Rekomendasi produk untuk Kasir
const getRecommendations = async (req, res) => {
  try {
    const { items, top_k = 3 } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Daftar produk harus diisi'
      });
    }

    const result = await getMarketBasketRecommendations(
      items,
      top_k
    );

    return res.status(200).json({
      success: true,
      message: 'Rekomendasi produk berhasil diambil',
      data: result
    });
  } catch (error) {
    console.error('Market Basket Recommendation Error:', error.message);

    return res.status(error.status || 500).json({
      success: false,
      message: error.status === 422
        ? error.message
        : 'Gagal mengambil rekomendasi produk'
    });
  }
};

// Melihat aturan asosiasi untuk Owner
const getRules = async (req, res) => {
  try {
    const {
      min_support_nota,
      min_confidence,
      min_lift,
      limit
    } = req.query;

    const result = await getMarketBasketRules({
      min_support_nota,
      min_confidence,
      min_lift,
      limit
    });

    return res.status(200).json({
      success: true,
      message: 'Aturan asosiasi berhasil diambil',
      data: result
    });
  } catch (error) {
    console.error('Market Basket Rules Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil aturan asosiasi'
    });
  }
};

// Penjelasan aturan asosiasi untuk Owner
const explainRules = async (req, res) => {
  try {
    const result = await explainMarketBasketRules(
      req.body || {}
    );

    return res.status(200).json({
      success: true,
      message: 'Penjelasan aturan berhasil diambil',
      data: result
    });
  } catch (error) {
    console.error('Market Basket Explain Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil penjelasan aturan'
    });
  }
};

module.exports = {
  checkHealth,
  getRecommendations,
  getRules,
  explainRules
};
