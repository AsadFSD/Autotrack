const express = require('express');
const router  = express.Router();
const jwt     = require('jsonwebtoken');
const ctrl      = require('../controllers/serviceCenter.controller');
const adminCtrl = require('../controllers/admin.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

const optionalAuth = (req, _res, next) => {
  let token = req.cookies?.token;
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) return next();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'autotrack_jwt_secret_key_super_secure_2026');
    req.user = payload;
  } catch {
  }
  next();
};

router.get('/cities',    ctrl.cities);
router.get('/nearby',    ctrl.nearby);
router.get('/by-city',   ctrl.byCity);
router.get('/calculate-charges',  ctrl.calculateCharges);
router.post('/calculate-charges', ctrl.calculateCharges);

router.get('/mine',   verifyJWT, requireRole('service_center', 'admin'), ctrl.getMine);
router.post('/mine',  verifyJWT, requireRole('service_center', 'admin'), ctrl.createMine);
router.put('/mine',   verifyJWT, requireRole('service_center', 'admin'), ctrl.updateMine);

router.get('/members', optionalAuth, adminCtrl.listMembers);
router.post('/members', verifyJWT, requireRole('service_center', 'admin'), adminCtrl.addMember);
router.get('/',          ctrl.list);
router.get('/:id',       ctrl.getOne);
router.post('/:id/review', verifyJWT, ctrl.review);

module.exports = router;
