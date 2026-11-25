const uploadModel = require('../models/upload.model');

async function uploadFile(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'file required' });
    const file = req.file;
    const url = `/uploads/${file.filename}`; 

    const upload = await uploadModel.createUpload({
      ownerId: req.user.id,
      filename: file.originalname,
      url,
      mime: file.mimetype,
      size: file.size
    });

    res.status(201).json({ upload });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadFile };
