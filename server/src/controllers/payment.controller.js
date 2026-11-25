const paymentModel = require('../models/payment.model');
const emergencyDispatchModel = require('../models/emergencyDispatch.model');
const { pool } = require('../config/db');
const { calculateServiceCharges } = require('../utils/serviceCharges');
const { createAndEmitNotification } = require('./notification.controller');

function emitPaymentEvent(req, eventName, payload) {
  try {
    const io = req.app.get('io');
    if (!io) return;
    io.emit(eventName, payload);
    if (payload?.user_id) {
      io.to(`user:${payload.user_id}`).emit(eventName, payload);
    }
    if (payload?.service_center_id) {
      io.to(`service-center:${payload.service_center_id}`).emit(eventName, payload);
    }
  } catch (err) {
    console.error('Error emitting payment event:', err.message);
  }
}

async function calculatePaymentQuote(req, res) {
  try {
    const {
      booking_type = 'maintenance',
      base_fee = 500,
      distance_km = 0,
      emergency_type = null
    } = req.body;

    let quote = {};

    if (booking_type === 'emergency_dispatch') {
      quote = emergencyDispatchModel.calculateEmergencyFee({
        emergencyType: emergency_type || 'other',
        distanceKm: distance_km,
        platformFee: 100
      });
    } else {
      const distanceCalc = calculateServiceCharges(distance_km, { baseInspectionFee: parseFloat(base_fee) || 500 });
      const rev = paymentModel.calculateRevenueBreakdown({
        baseFee: distanceCalc.base_inspection_fee,
        distanceCharge: distanceCalc.service_charge,
        platformFee: 50
      });

      quote = {
        booking_type: 'maintenance',
        base_fee: rev.base_fee,
        distance_charge: rev.distance_charge,
        platform_fee: rev.platform_fee,
        emergency_surcharge: 0,
        total_payable: rev.amount,
        platform_revenue: rev.platform_revenue,
        service_center_payout: rev.service_center_payout,
        distance_km: distanceCalc.distance_km,
        distance_tier: distanceCalc.tier_name,
        is_over_4km: distanceCalc.is_over_4km,
        currency: 'PKR',
        breakdown: distanceCalc.breakdown
      };
    }

    return res.json({
      success: true,
      quote,
      supported_methods: [
        {
          id: 'jazzcash',
          name: 'JazzCash Mobile Account',
          icon: 'jazzcash',
          description: 'Instant payment via JazzCash Wallet MPIN / SMS Prompt',
          badge: 'Most Popular in Pakistan',
          instant: true
        },
        {
          id: 'easypaisa',
          name: 'EasyPaisa Direct Pay',
          icon: 'easypaisa',
          description: 'Pay directly with EasyPaisa Account or Push OTP',
          badge: 'Fast & Secure',
          instant: true
        },
        {
          id: 'card',
          name: 'Debit / Credit Card',
          icon: 'card',
          description: 'Visa, MasterCard, PayPak, or UnionPay (3D Secure)',
          badge: 'Zero Surcharge',
          instant: true
        }
      ]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function processPayment(req, res) {
  try {
    const user_id = req.user.id;
    const {
      payment_id = null,
      booking_type = 'maintenance',
      booking_id = null,
      service_center_id = null,
      amount,
      base_fee = 500,
      distance_charge = 0,
      emergency_surcharge = 0,
      platform_fee = 50,
      payment_method = 'jazzcash',
      payment_gateway = 'simulated',
      payer_account = '',
      payer_name = '',
      metadata = {}
    } = req.body;

    if (!payment_method) {
      return res.status(400).json({ error: 'Payment method is required' });
    }

    if (payment_method === 'cash_on_delivery') {
      return res.status(400).json({
        error: 'Cash on delivery is no longer supported. Please use JazzCash, EasyPaisa, or Debit/Credit Card.'
      });
    }

    if (payment_id) {
      const existing = await paymentModel.getPaymentById(payment_id);
      if (existing) {
        const gwRef = existing.gateway_reference || `AUTH-${payment_method.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;

        await pool.query(
          `UPDATE payments 
           SET status = 'completed',
               payment_method = $1,
               payer_account = $2,
               payer_name = $3,
               gateway_reference = $4,
               paid_at = now(),
               updated_at = now()
           WHERE id = $5`,
          [
            payment_method,
            payer_account || (payment_method === 'card' ? '**** **** **** 4242' : '+92 300 1234567'),
            payer_name || `${req.user.first_name || 'Customer'} ${req.user.last_name || ''}`.trim(),
            gwRef,
            payment_id
          ]
        );

        const updated = await paymentModel.getPaymentById(payment_id);

        if (updated.booking_id && updated.booking_type === 'emergency_dispatch') {
          try {
            await emergencyDispatchModel.updateDispatchProgress(updated.booking_id, {
              payment_status: 'paid',
              status: 'completed',
              progress_step: 6
            });
          } catch {}
        }

        emitPaymentEvent(req, 'payment_completed', {
          payment_id: updated.id,
          transaction_id: updated.transaction_id,
          user_id,
          service_center_id: updated.service_center_id,
          amount: updated.amount,
          currency: updated.currency,
          payment_method,
          booking_id: updated.booking_id,
          booking_type: updated.booking_type
        });

        await createAndEmitNotification(
          user_id,
          'payment_successful',
          {
            title: 'Payment Confirmed',
            message: `Your payment of PKR ${Number(updated.amount).toLocaleString()} via ${payment_method.toUpperCase()} has been confirmed (Txn: ${updated.transaction_id}).`,
            data: {
              payment_id: updated.id,
              transaction_id: updated.transaction_id,
              amount: updated.amount,
              booking_id: updated.booking_id
            }
          },
          req
        );

        return res.status(200).json({
          success: true,
          message: 'Service bill paid successfully',
          payment: updated,
          receipt: {
            transaction_id: updated.transaction_id,
            gateway_reference: updated.gateway_reference,
            amount: updated.amount,
            currency: 'PKR',
            payment_method,
            paid_at: updated.paid_at,
            payer_name: updated.payer_name,
            payer_account: updated.payer_account,
            breakdown: {
              base_fee: updated.base_fee,
              distance_charge: updated.distance_charge,
              emergency_surcharge: updated.emergency_surcharge,
              platform_fee: updated.platform_fee,
              total: updated.amount
            }
          }
        });
      }
    }

    const transaction_id = paymentModel.generateTxnId(payment_method);
    const gateway_reference = `AUTH-${payment_method.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const payment = await paymentModel.createPaymentRecord({
      user_id,
      booking_id,
      booking_type,
      service_center_id,
      amount,
      base_fee,
      distance_charge,
      emergency_surcharge,
      platform_fee,
      payment_method,
      payment_gateway,
      transaction_id,
      gateway_reference,
      status: 'completed',
      payer_account: payer_account || (payment_method === 'card' ? '**** **** **** 4242' : '+92 300 1234567'),
      payer_name: payer_name || `${req.user.first_name || 'Customer'} ${req.user.last_name || ''}`.trim(),
      metadata: {
        ...metadata,
        gateway_credentials_used: {
          account: payer_account,
          simulated_at: new Date().toISOString(),
          gateway_version: '3.0_sandbox_bridge'
        }
      }
    });

    if (booking_id) {
      if (booking_type === 'maintenance') {
        await pool.query(
          `UPDATE maintenance_schedules 
           SET payment_id = $1, payment_status = 'paid', updated_at = now()
           WHERE id = $2`,
          [payment.id, booking_id]
        );
      } else if (booking_type === 'emergency_dispatch') {
        await pool.query(
          `UPDATE emergency_dispatches 
           SET payment_id = $1, payment_status = 'paid', updated_at = now()
           WHERE id = $2`,
          [payment.id, booking_id]
        );
      }
    }

    emitPaymentEvent(req, 'payment_completed', {
      payment_id: payment.id,
      transaction_id: payment.transaction_id,
      user_id,
      service_center_id,
      amount: payment.amount,
      currency: payment.currency,
      payment_method: payment.payment_method,
      booking_id,
      booking_type
    });

    await createAndEmitNotification(
      user_id,
      'payment_successful',
      {
        title: 'Payment Successful',
        message: `Your payment of PKR ${Number(payment.amount).toLocaleString()} via ${payment_method.toUpperCase()} has been confirmed (Txn: ${payment.transaction_id}).`,
        data: {
          payment_id: payment.id,
          transaction_id: payment.transaction_id,
          amount: payment.amount,
          booking_id
        }
      },
      req
    );

    return res.status(201).json({
      success: true,
      message: 'Payment processed successfully',
      payment,
      receipt: {
        transaction_id: payment.transaction_id,
        gateway_reference: payment.gateway_reference,
        amount: payment.amount,
        currency: 'PKR',
        payment_method: payment.payment_method,
        paid_at: payment.paid_at,
        payer_name: payment.payer_name,
        payer_account: payment.payer_account,
        breakdown: {
          base_fee: payment.base_fee,
          distance_charge: payment.distance_charge,
          emergency_surcharge: payment.emergency_surcharge,
          platform_fee: payment.platform_fee,
          total: payment.amount
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getPaymentHistory(req, res) {
  try {
    const user = req.user;
    const role = String(user?.role || '').toUpperCase();
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
    const offset = (page - 1) * limit;

    let result;
    if (['ADMIN', 'SUPER_ADMIN'].includes(role)) {
      result = await paymentModel.getAllPayments(limit, offset);
    } else if (role === 'SERVICE_CENTER') {
      const { rows } = await pool.query(`SELECT service_center_id FROM service_center_members WHERE user_id = $1 LIMIT 1`, [user.id]);
      const scId = rows[0]?.service_center_id;
      if (scId) {
        result = await paymentModel.getPaymentsForServiceCenter(scId, limit, offset);
      } else {
        result = { payments: [], total: 0 };
      }
    } else {
      result = await paymentModel.getPaymentsForUser(user.id, limit, offset);
    }

    return res.json({
      success: true,
      payments: result.payments,
      meta: {
        page,
        limit,
        total: result.total,
        total_pages: Math.ceil(result.total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getPaymentDetails(req, res) {
  try {
    const { id } = req.params;
    const payment = await paymentModel.getPaymentById(id);

    if (!payment) {
      return res.status(404).json({ error: 'Payment record not found' });
    }

    const user = req.user;
    const role = String(user.role || '').toUpperCase();
    if (String(payment.user_id) !== String(user.id) && role !== 'ADMIN') {
      return res.status(403).json({ error: 'Unauthorized to view this payment receipt' });
    }

    return res.json({ success: true, payment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getPendingPayments(req, res) {
  try {
    const userId = req.user.id;
    const bills = await paymentModel.getPendingPaymentsForUser(userId);
    return res.json({
      success: true,
      pending_bills: bills
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function createServiceReceipt(req, res) {
  try {
    const {
      user_id,
      vehicle_id = null,
      service_center_id = null,
      booking_id = null,
      booking_type = 'service_receipt',
      service_title = 'Emergency Roadside Mechanical Repair',
      labor_fee = 0,
      parts_fee = 0,
      notes = '',
      total_amount
    } = req.body;

    if (!user_id) {
      return res.status(400).json({ success: false, message: 'Customer user_id is required' });
    }

    let scId = service_center_id;
    if (!scId && String(req.user.role || '').toUpperCase() === 'SERVICE_CENTER') {
      const { rows } = await pool.query(
        `SELECT id FROM service_centers WHERE owner_user_id = $1 OR created_by = $1 LIMIT 1`,
        [req.user.id]
      ).catch(() => ({ rows: [] }));
      scId = rows[0]?.id || req.user.service_center_id || null;
    }

    const labor = Math.max(0, parseFloat(labor_fee) || 0);
    const parts = Math.max(0, parseFloat(parts_fee) || 0);
    const calculatedTotal = total_amount != null ? parseFloat(total_amount) : (labor + parts);

    const transaction_id = `BILL-${Math.floor(10000000 + Math.random() * 90000000)}`;

    const payment = await paymentModel.createPaymentRecord({
      user_id,
      booking_id,
      booking_type,
      service_center_id: scId,
      amount: calculatedTotal,
      base_fee: labor,
      emergency_surcharge: parts,
      platform_fee: 50,
      distance_charge: 0,
      payment_method: 'pending',
      payment_gateway: 'simulated',
      transaction_id,
      status: 'pending',
      metadata: {
        service_title,
        labor_fee: labor,
        parts_fee: parts,
        notes,
        vehicle_id,
        created_by_role: req.user.role,
        created_by_id: req.user.id
      }
    });

    emitPaymentEvent(req, 'service_receipt_created', {
      payment_id: payment.id,
      user_id,
      service_center_id: scId,
      amount: payment.amount,
      service_title,
      notes
    });

    await createAndEmitNotification(
      user_id,
      'service_receipt_issued',
      {
        title: 'New Service Bill Issued',
        message: `A service invoice for PKR ${Number(payment.amount).toLocaleString()} (${service_title}) is ready for payment on your dashboard.`,
        data: {
          payment_id: payment.id,
          amount: payment.amount,
          service_title
        }
      },
      req
    );

    return res.status(201).json({
      success: true,
      message: 'Service receipt invoice created successfully',
      receipt: payment
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getRevenueAnalytics(req, res) {
  try {
    const user = req.user;
    const role = String(user.role || '').toUpperCase();
    let serviceCenterId = null;

    if (role === 'SERVICE_CENTER') {
      const { rows } = await pool.query(
        `SELECT id FROM service_centers 
         WHERE owner_user_id = $1 OR created_by = $1 OR id::text = $2
         UNION
         SELECT service_center_id as id FROM service_center_members WHERE user_id = $1
         LIMIT 1`,
        [user.id, user.service_center_id || user.id]
      ).catch(() => ({ rows: [] }));

      if (rows[0]?.id) {
        serviceCenterId = rows[0].id;
      }
    }

    const analytics = await paymentModel.getRevenueAnalytics(serviceCenterId);

    if (role === 'SERVICE_CENTER') {
      const paymentsRes = serviceCenterId 
        ? await paymentModel.getPaymentsForServiceCenter(serviceCenterId, 50, 0)
        : { payments: [] };

      const workshopEarnings = {
        total_earnings: Number(analytics.summary.total_service_center_payout || 0),
        total_completed_orders: Number(analytics.summary.total_transactions || 0),
        gross_invoiced: Number(analytics.summary.gross_booking_value || 0),
        currency: 'PKR',
        by_payment_method: analytics.summary.by_payment_method || {}
      };

      const safePayments = (paymentsRes.payments || []).map(p => ({
        id: p.id,
        transaction_id: p.transaction_id,
        booking_type: p.booking_type,
        booking_id: p.booking_id,
        amount: Number(p.amount),
        net_earned: Number(p.service_center_payout),
        payment_method: p.payment_method,
        status: p.status,
        payer_name: p.payer_name || 'Customer',
        created_at: p.created_at,
        paid_at: p.paid_at,
        first_name: p.first_name,
        last_name: p.last_name
      }));

      return res.json({
        success: true,
        role: 'SERVICE_CENTER',
        service_center_id: serviceCenterId,
        earnings: workshopEarnings,
        payments: safePayments
      });
    }

    return res.json({
      success: true,
      analytics,
      role
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  calculatePaymentQuote,
  processPayment,
  getPaymentHistory,
  getPaymentDetails,
  getRevenueAnalytics,
  getPendingPayments,
  createServiceReceipt
};
