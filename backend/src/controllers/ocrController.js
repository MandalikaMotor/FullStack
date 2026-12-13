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

    // Integrasi OCR milik AI Engineer
    // Akan dihubungkan setelah endpoint OCR tersedia.

    return res.status(503).json({
      success: false,
      message: 'Foto nota berhasil diterima, tetapi layanan OCR belum terhubung',
      code: 'OCR_NOT_CONNECTED',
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