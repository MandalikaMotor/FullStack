const MARKET_BASKET_URL = process.env.MARKET_BASKET_SERVICE_URL;

const getRecommendations = async (req, res) => {
  try {
    const { items, top_k = 3 } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Daftar barang belum tersedia.'
      });
    }

    if (!MARKET_BASKET_URL) {
      return res.status(500).json({
        success: false,
        message: 'URL layanan Market Basket belum dikonfigurasi.'
      });
    }

    const headers = { 'Content-Type': 'application/json' };

    if (process.env.MARKET_BASKET_API_KEY) {
      headers['X-API-Key'] = process.env.MARKET_BASKET_API_KEY;
    }

    const response = await fetch(
      `${MARKET_BASKET_URL.replace(/\/$/, '')}/recommend`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ items, top_k })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: result.detail || result.message || 'Rekomendasi Market Basket gagal.'
      });
    }

    return res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('MARKET BASKET ERROR:', error.message);

    return res.status(502).json({
      success: false,
      message: 'Tidak dapat menghubungi layanan Market Basket.'
    });
  }
};

module.exports = { getRecommendations };
