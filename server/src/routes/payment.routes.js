const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);
router.post('/calculate-quote', paymentController.calculatePaymentQuote);
router.post('/process', paymentController.processPayment);
router.get('/history', paymentController.getPaymentHistory);
router.get('/revenue-analytics', paymentController.getRevenueAnalytics);
router.get('/pending', paymentController.getPendingPayments);
router.post('/create-receipt', paymentController.createServiceReceipt);
router.get('/:id', paymentController.getPaymentDetails);

module.exports = router;
