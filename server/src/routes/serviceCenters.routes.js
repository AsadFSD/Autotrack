const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/serviceCenter.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.get('/cities',    ctrl.cities);
router.get('/nearby',    ctrl.nearby);
router.get('/by-city',   ctrl.byCity);

router.get('/mine',   verifyJWT, requireRole('service_center','admin'), ctrl.getMine);
router.post('/mine',  verifyJWT, requireRole('service_center','admin'), ctrl.createMine);
router.put('/mine',   verifyJWT, requireRole('service_center','admin'), ctrl.updateMine);

router.get('/',          ctrl.list);
router.get('/:id',       ctrl.getOne);
router.post('/:id/review', verifyJWT, ctrl.review);

module.exports = router;
