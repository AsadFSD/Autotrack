const { pool } = require('../config/db');
const { UPLOADS_DIR } = require('../middleware/upload');
const path = require('path');

async function uploadFile(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'file required' });
    const file = req.file;
    const url = `/uploads/${file.filename}`; 

    const r = await pool.query(
      'INSERT INTO uploads (owner_id, filename, url, mime, size) VALUES ($1,$2,$3,$4,$5) RETURNING id,filename,url',
      [req.user.id, file.originalname, url, file.mimetype, file.size]
    );

    res.status(201).json({ upload: r.rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadFile };
