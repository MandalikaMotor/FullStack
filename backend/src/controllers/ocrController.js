const FormData = global.FormData;
const { Blob } = global;

const OCR_URL = process.env.OCR_SERVICE_URL;

const processOcrNota = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'File nota belum dikirim.'
      });
    }

    if (!OCR_URL) {
      return res.status(500).json({
        success: false,
        message: 'URL layanan OCR belum dikonfigurasi.'
      });
    }

    const formData = new FormData();
    formData.append(
      'files',
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname
    );

    const headers = {};
    if (process.env.OCR_API_KEY) {
      headers['X-API-Key'] = process.env.OCR_API_KEY;
    }

    const response = await fetch(
      `${OCR_URL.replace(/\/$/, '')}/ocr-nota`,
      {
        method: 'POST',
        headers,
        body: formData
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: result.detail || result.message || 'Layanan OCR gagal memproses nota.'
      });
    }

    const nota = result.hasil?.[0];

    if (!nota) {
      return res.status(422).json({
        success: false,
        message: 'Tidak ada data nota yang berhasil dibaca.',
        detail: result.galat || []
      });
    }

    const items = (nota.items || []).map((item, index) => ({
      id: `OCR-${Date.now()}-${index}`,
      nama: item.nama_item || 'Item tidak dikenal',
      type: item.jenis_item === 'sparepart' ? 'part' : 'servis',
      qty: Number(item.qty) || 1,
      harga: Number(item.harga_satuan) || Number(item.subtotal) || 0
    }));

    return res.json({
      success: true,
      notaAsli: nota.nomor_nota || '',
      tanggalNota: nota.tanggal || '',
      pelanggan: nota.nama_pelanggan || '',
      platNomor: nota.plat_nomor || '',
      metode: nota.metode_pembayaran || 'Tunai',
      items,
      total: Number(nota.total) || 0,
      rawText: JSON.stringify(nota, null, 2)
    });
  } catch (error) {
    console.error('OCR ERROR:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Tidak dapat menghubungi layanan OCR.'
    });
  }
};

module.exports = { processOcrNota };
