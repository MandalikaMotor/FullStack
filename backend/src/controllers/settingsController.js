const db = require('../config/postgres');

async function getWorkshopSettings(req, res) {
  try {
    const { rows } = await db.query(
      `SELECT *
       FROM app.workshop_settings
       WHERE id = 1`
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengaturan bengkel tidak ditemukan'
      });
    }

    return res.json({
      success: true,
      data: rows[0]
    });

  } catch (error) {
    console.error('[Settings]', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil pengaturan bengkel'
    });
  }
}

async function updateWorkshopSettings(req, res) {
  try {
    const {
      workshop_name,
      whatsapp,
      address,
      operating_hours
    } = req.body || {};

    if (
      typeof workshop_name !== 'string' ||
      !workshop_name.trim() ||
      workshop_name.length > 150 ||
      typeof whatsapp !== 'string' ||
      whatsapp.length > 30 ||
      typeof address !== 'string' ||
      address.length > 1000 ||
      typeof operating_hours !== 'string' ||
      operating_hours.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Data pengaturan tidak valid'
      });
    }

    const { rows } = await db.query(
      `UPDATE app.workshop_settings
       SET workshop_name = $1,
           whatsapp = $2,
           address = $3,
           operating_hours = $4,
           updated_at = NOW()
       WHERE id = 1
       RETURNING *`,
      [
        workshop_name.trim(),
        whatsapp.trim() || null,
        address.trim(),
        operating_hours.trim()
      ]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengaturan bengkel tidak ditemukan'
      });
    }

    return res.json({
      success: true,
      message: 'Pengaturan berhasil disimpan',
      data: rows[0]
    });

  } catch (error) {
    console.error('[Settings]', error.message);

    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan pengaturan bengkel'
    });
  }
}

module.exports = {
  getWorkshopSettings,
  updateWorkshopSettings
};