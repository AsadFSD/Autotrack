const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const userController = require('../controllers/user.controller');
const { body } = require('express-validator');
const { verifyJWT } = require('../middleware/auth');
const { authLimiter, forgotPasswordLimiter } = require('../middleware/rateLimiter');

router.post('/register', [
  body('email').isEmail(),
  body('password').isLength({ min: 8 }),
  body('role').isIn(['owner','service_center'])
], authController.register);

router.post('/login', authLimiter, [body('email').trim().notEmpty(), body('password').exists()], authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/logout', authController.logout);
router.post('/forgot-password', forgotPasswordLimiter, [body('email').isEmail()], authController.forgotPassword);
router.post('/reset-password', [body('token').exists(), body('password').isLength({ min: 8 })], authController.resetPassword);

router.get('/profile', verifyJWT, userController.me);

module.exports = router;
