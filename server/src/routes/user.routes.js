const express = require('express');
const router  = express.Router();
const userController = require('../controllers/user.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT);

router.get('/me', userController.me);
router.put('/me', userController.updateProfile);
router.get('/check-username/:username', userController.checkUsernameAvailability);
router.get('/by-username/:username', requireRole('admin', 'service_center', 'owner'), userController.getUserByUsername);
router.get('/', requireRole('admin'), userController.listUsers);
router.get('/:id', requireRole('admin', 'service_center', 'owner'), userController.getUserById);
router.put('/:id',    requireRole('admin'), userController.updateUser);
router.patch('/:id/toggle-status', requireRole('admin'), userController.toggleStatus);
router.delete('/:id', requireRole('admin'), userController.deleteUser);

module.exports = router;
