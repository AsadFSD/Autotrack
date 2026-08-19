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
const serviceCenterAdminRoutes  = require('./serviceCenterAdmin.routes');
const serviceRecordAdminRoutes  = require('./serviceRecordAdmin.routes');
const adminControlRoutes        = require('./adminControl.routes');
const analyticsRoutes           = require('./analytics.routes');

router.use('/auth',             authRoutes);
router.use('/users',            userRoutes);
router.use('/dashboard',        dashboardRoutes);
router.use('/vehicles',         vehicleRoutes);
// Nested service routes
router.use('/vehicles/:vehicleId/services', serviceRoutes);
router.use('/services',         serviceRoutes);
router.use('/notifications',    notificationRoutes);
router.use('/maintenance',      maintenanceRoutes);
router.use('/uploads',          uploadsRoutes);
router.use('/analytics',        analyticsRoutes);
// New v3 routes
router.use('/service-centers',  serviceCenterRoutes);
router.use('/email',            emailRoutes);
// Phase 1: Ownership management
router.use('/ownership',        ownershipRoutes);
// Phase 4: Admin control (canonical admin control flow — disputes, suspended, flagged)
// MUST come before serviceCenterAdmin so /service-centers/suspended isn't caught by /:id
router.use('/admin',            adminControlRoutes);
// Legacy admin routes (stats/users/audit/perf)
router.use('/admin',            require('./admin.routes'));
// Phase 2: Service center admin (branch & member management)
router.use('/admin',            serviceCenterAdminRoutes);
// Phase 3: Service records
router.use('/service-records',  serviceRecordAdminRoutes);
// Temporary compatibility alias; prefer /admin/*
router.use('/admin-control',    adminControlRoutes);

router.get('/', (_req, res) => res.json({ ok: true, version: '3.0', app: 'AutoTrack API' }));

module.exports = router;
