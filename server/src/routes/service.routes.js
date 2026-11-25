const express = require('express');
const router  = express.Router({ mergeParams: true });
const sc      = require('../controllers/service.controller');
const { verifyJWT } = require('../middleware/auth');
const { uploadMiddleware } = require('../middleware/upload');

router.use(verifyJWT);

router.get('/user/:userId', sc.getByUser);   
router.post('/',     sc.create);
router.get('/',      sc.getAll);
router.get('/:id',   sc.getById);
router.post('/:id/invoice', uploadMiddleware.single('invoice'), sc.uploadInvoice);
router.post('/:id/assignments', sc.assignTechnician);
router.post('/:id/assign', sc.assignTechnician);
router.put('/:id',   sc.update);
router.delete('/:id', sc.remove);

module.exports = router;
