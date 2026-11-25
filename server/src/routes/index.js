const express = require('express');
const router  = express.Router();

const authRoutes                = require('./auth.routes');
const userRoutes                = require('./user.routes');
const dashboardRoutes           = require('./dashboard.routes');
const vehicleRoutes             = require('./vehicle.routes');
const notificationRoutes        = require('./notification.routes');
const maintenanceRoutes         = require('./maintenance.routes');
const uploadsRoutes             = require('./uploads.routes');
const serviceRoutes             = require('./service.routes');
const serviceCenterRoutes       = require('./serviceCenters.routes');
const emailRoutes               = require('./email.routes');
const ownershipRoutes           = require('./ownership.routes');
const serviceRecordAdminRoutes  = require('./serviceRecordAdmin.routes');
const adminRoutes               = require('./admin.routes');
const analyticsRoutes           = require('./analytics.routes');
const paymentRoutes             = require('./payment.routes');
const emergencyRoutes           = require('./emergencyDispatch.routes');

router.use('/auth',             authRoutes);
router.use('/users',            userRoutes);
router.use('/dashboard',        dashboardRoutes);
router.use('/vehicles',         vehicleRoutes);
router.use('/vehicles/:vehicleId/services', serviceRoutes);
router.use('/services',         serviceRoutes);
router.use('/notifications',    notificationRoutes);
router.use('/maintenance',      maintenanceRoutes);
router.use('/payments',         paymentRoutes);
router.use('/emergency',        emergencyRoutes);
router.use('/uploads',          uploadsRoutes);
router.use('/analytics',        analyticsRoutes);
router.use('/service-centers',  serviceCenterRoutes);
router.use('/service-center',   serviceCenterRoutes);
router.use('/email',            emailRoutes);
router.use('/ownership',        ownershipRoutes);
router.use('/admin',            adminRoutes);
router.use('/service-records',  serviceRecordAdminRoutes);
router.use('/admin-control',    adminRoutes);

router.get('/csrf-token', (req, res) => {
  const token = req.cookies && req.cookies['csrf-token'];
  res.json({ csrfToken: token || req.headers['x-csrf-token'] || null });
});

router.get('/', (_req, res) => res.json({ ok: true, version: '3.0', app: 'AutoTrack API' }));

module.exports = router;
