const scanNota = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Foto nota wajib diunggah',
      });
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: 'Format foto harus JPG, PNG, atau WEBP',
      });
    }

    const buffer = req.file.buffer;

    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;

    const isPng =
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );

    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';

    const validImage =
      (req.file.mimetype === 'image/jpeg' && isJpeg) ||
      (req.file.mimetype === 'image/png' && isPng) ||
      (req.file.mimetype === 'image/webp' && isWebp);

    if (!validImage) {
      return res.status(400).json({
        success: false,
        message: 'Isi file tidak sesuai dengan format gambar',
      });
    }

    const formData = new FormData();

    const image = new Blob(
      [buffer],
      { type: req.file.mimetype }
    );

    formData.append('image', image, req.file.originalname);

    const ocrUrl = (
      process.env.OCR_SERVICE_URL ||
      'http://127.0.0.1:8001'
    ).replace(/\/+$/, '');

    let response;

    try {
      response = await fetch(`${ocrUrl}/scan-nota`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(120000),
      });
    } catch (error) {
      console.error('OCR connection error:', error.message);

      return res.status(503).json({
        success: false,
        message: 'Layanan OCR tidak tersedia atau terlalu lama merespons',
        code: 'OCR_SERVICE_UNAVAILABLE',
      });
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      return res.status(502).json({
        success: false,
        message:
          typeof result.detail === 'string'
            ? result.detail
            : 'Layanan OCR gagal membaca nota',
        code: 'OCR_SCAN_FAILED',
      });
    }

    const nota = result.data;

    if (!nota || !Array.isArray(nota.items)) {
      return res.status(502).json({
        success: false,
        message: 'Format hasil OCR tidak valid',
      });
    }

    return res.json({
      success: true,
      message: 'Foto nota berhasil dibaca',
      data: {
        nomor_nota: nota.nomor_nota ?? null,
        tanggal: nota.tanggal ?? null,
        kepada: nota.kepada ?? null,
        items: nota.items,
        total: nota.total ?? null,
        total_ragu: nota.total_ragu,
        pemeriksaan: result.pemeriksaan || [],
        perlu_review: true,
      },
    });

  } catch (error) {
    console.error('OCR scan error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal memproses foto nota',
    });
  }
};

module.exports = {
  scanNota,
};