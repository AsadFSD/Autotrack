const express = require('express');
const router = express.Router();
const { verifyJWT } = require('../middleware/auth');
const uploadController = require('../controllers/upload.controller');
const { uploadMiddleware } = require('../middleware/upload');

router.post('/', verifyJWT, uploadMiddleware.single('file'), uploadController.uploadFile);

module.exports = router;
