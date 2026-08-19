const multer = require('multer');

function errorHandler(err, req, res, next) {
  console.error(err);
  
  // Handle Multer file upload errors
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size exceeds 5 MB limit.' });
    }
    if (err.code === 'FILE_TOO_LARGE') {
      return res.status(400).json({ error: 'File size exceeds 5 MB limit.' });
    }
    return res.status(400).json({ error: err.message || 'File upload error.' });
  }
  
  // Handle custom file filter errors
  if (err.message && err.message.includes('Only PDF, JPEG, PNG')) {
    return res.status(400).json({ error: err.message });
  }
  
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
}

module.exports = { errorHandler };
