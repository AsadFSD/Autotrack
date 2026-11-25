const { pool } = require('../config/db');

function generateTxnId(method = 'jazzcash') {
  const prefixMap = {
    jazzcash: 'TXN-JC',
    easypaisa: 'TXN-EP',
    card: 'TXN-CC',
    bank_transfer: 'TXN-BT'
  };
  const prefix = prefixMap[method.toLowerCase()] || 'TXN-PAY';
  const randomNum = Math.floor(10000000 + Math.random() * 90000000);
  const timestamp = Date.now().toString().slice(-4);
  return `${prefix}-${randomNum}${timestamp}`;
}

function calculateRevenueBreakdown({
  baseFee = 500,
  distanceCharge = 0,
  emergencySurcharge = 0,
  platformFee = 50,
  commissionPercent = 10
}) {
  const bFee = Math.max(0, parseFloat(baseFee) || 0);
  const distFee = Math.max(0, parseFloat(distanceCharge) || 0);
  const emergFee = Math.max(0, parseFloat(emergencySurcharge) || 0);
  const platFee = Math.max(0, parseFloat(platformFee) || 0);
  const commRate = Math.min(100, Math.max(0, parseFloat(commissionPercent) || 10)) / 100;

  const totalAmount = bFee + distFee + emergFee + platFee;

  const baseCommission = Math.round((bFee + emergFee) * commRate);
  const distancePlatformShare = Math.round(distFee * 0.15);
  const platformRevenue = baseCommission + platFee + distancePlatformShare;

  const serviceCenterPayout = Math.max(0, totalAmount - platformRevenue);

  return {
    amount: totalAmount,
    base_fee: bFee,
    distance_charge: distFee,
    emergency_surcharge: emergFee,
    platform_fee: platFee,
    platform_revenue: platformRevenue,
    service_center_payout: serviceCenterPayout,
    commission_rate: commRate * 100,
    currency: 'PKR'
  };
}

async function createPaymentRecord(data) {
  const {
    user_id,
    booking_id = null,
    booking_type = 'maintenance',
    service_center_id = null,
    amount,
    base_fee = 0,
    distance_charge = 0,
    platform_fee = 50,
    emergency_surcharge = 0,
    payment_method = 'jazzcash',
    payment_gateway = 'simulated',
    status = 'completed',
    payer_account = '',
    payer_name = '',
    metadata = {}
  } = data;

  const rev = calculateRevenueBreakdown({
    baseFee: base_fee,
    distanceCharge: distance_charge,
    emergencySurcharge: emergency_surcharge,
    platformFee: platform_fee
  });

  const finalAmount = amount != null ? parseFloat(amount) : rev.amount;
  const transaction_id = data.transaction_id || generateTxnId(payment_method);
  const gateway_reference = data.gateway_reference || `GW-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

  const query = `
    INSERT INTO payments (
      user_id, booking_id, booking_type, service_center_id, amount,
      base_fee, distance_charge, platform_fee, emergency_surcharge,
      service_center_payout, platform_revenue, currency, payment_method,
      payment_gateway, transaction_id, gateway_reference, status,
      payer_account, payer_name, metadata, paid_at
    ) VALUES (
      $1, $2, $3, $4, $5,
      $6, $7, $8, $9,
      $10, $11, $12, $13,
      $14, $15, $16, $17,
      $18, $19, $20, $21
    )
    RETURNING *
  `;

  const params = [
    user_id,
    booking_id,
    booking_type,
    service_center_id,
    finalAmount,
    rev.base_fee,
    rev.distance_charge,
    rev.platform_fee,
    rev.emergency_surcharge,
    rev.service_center_payout,
    rev.platform_revenue,
    'PKR',
    payment_method,
    payment_gateway,
    transaction_id,
    gateway_reference,
    status,
    payer_account,
    payer_name,
    JSON.stringify({ ...metadata, breakdown: rev }),
    status === 'completed' ? new Date().toISOString() : null
  ];

  const { rows } = await pool.query(query, params);
  return rows[0];
}

async function getPaymentById(id) {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, 
              u.first_name, u.last_name, u.email as user_email, u.phone as user_phone,
              sc.name as service_center_name, sc.address as service_center_address, sc.phone as service_center_phone
       FROM payments p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN service_centers sc ON p.service_center_id = sc.id
       WHERE p.id = $1`,
      [id]
    );
    return rows[0] || null;
  } catch (err) { if (err) undefined; }
}

async function getPaymentByTxnId(transactionId) {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, 
              u.first_name, u.last_name, u.email as user_email,
              sc.name as service_center_name
       FROM payments p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN service_centers sc ON p.service_center_id = sc.id
       WHERE p.transaction_id = $1`,
      [transactionId]
    );
    return rows[0] || null;
  } catch (err) { if (err) undefined; }
}

async function getPaymentsForUser(userId, limit = 20, offset = 0) {
  try {
    const countRes = await pool.query(`SELECT COUNT(*) FROM payments WHERE user_id = $1`, [userId]);
    const total = parseInt(countRes.rows[0]?.count || 0);

    const { rows } = await pool.query(
      `SELECT p.*, 
              sc.name as service_center_name,
              ms.service_name as maintenance_service_name,
              ed.title as emergency_title
       FROM payments p
       LEFT JOIN service_centers sc ON p.service_center_id = sc.id
       LEFT JOIN maintenance_schedules ms ON (p.booking_id = ms.id AND p.booking_type = 'maintenance')
       LEFT JOIN emergency_dispatches ed ON (p.booking_id = ed.id AND p.booking_type = 'emergency_dispatch')
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return { payments: rows, total };
  } catch {
    return { payments: [], total: 0 };
  }
}

async function getPaymentsForServiceCenter(serviceCenterId, limit = 20, offset = 0) {
  try {
    const countRes = await pool.query(`SELECT COUNT(*) FROM payments WHERE service_center_id = $1`, [serviceCenterId]);
    const total = parseInt(countRes.rows[0]?.count || 0);

    const { rows } = await pool.query(
      `SELECT p.*, 
              u.first_name, u.last_name, u.email as user_email, u.phone as user_phone
       FROM payments p
       JOIN users u ON p.user_id = u.id
       WHERE p.service_center_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [serviceCenterId, limit, offset]
    );

    return { payments: rows, total };
  } catch {
    return { payments: [], total: 0 };
  }
}

async function getRevenueAnalytics(serviceCenterId = null) {
  try {
    let whereClause = `WHERE p.status = 'completed'`;
    const params = [];

    if (serviceCenterId) {
      whereClause += ` AND p.service_center_id = $1`;
      params.push(serviceCenterId);
    }

    const query = `
      SELECT 
        COUNT(p.id) as total_transactions,
        COALESCE(SUM(p.amount), 0) as gross_booking_value,
        COALESCE(SUM(p.platform_revenue), 0) as total_platform_revenue,
        COALESCE(SUM(p.service_center_payout), 0) as total_service_center_payout,
        COALESCE(SUM(p.distance_charge), 0) as total_distance_charges_collected,
        COALESCE(SUM(p.emergency_surcharge), 0) as total_emergency_charges_collected,
        COALESCE(SUM(p.platform_fee), 0) as total_platform_tech_fees,
        COALESCE(SUM(CASE WHEN p.payment_method = 'jazzcash' THEN p.amount ELSE 0 END), 0) as jazzcash_volume,
        COALESCE(SUM(CASE WHEN p.payment_method = 'easypaisa' THEN p.amount ELSE 0 END), 0) as easypaisa_volume,
        COALESCE(SUM(CASE WHEN p.payment_method = 'card' THEN p.amount ELSE 0 END), 0) as card_volume
      FROM payments p
      ${whereClause}
    `;

    const { rows } = await pool.query(query, params);
    const summary = rows[0] || {};

    const dailyQuery = `
      SELECT 
        DATE_TRUNC('day', p.created_at)::date as date,
        COUNT(p.id) as transactions,
        COALESCE(SUM(p.amount), 0) as daily_gross,
        COALESCE(SUM(p.platform_revenue), 0) as daily_platform_revenue
      FROM payments p
      ${whereClause} AND p.created_at >= NOW() - INTERVAL '30 days'
      GROUP BY DATE_TRUNC('day', p.created_at)::date
      ORDER BY date ASC
    `;

    const { rows: dailyRows } = await pool.query(dailyQuery, params).catch(() => ({ rows: [] }));

    return {
      summary: {
        total_transactions: parseInt(summary.total_transactions || 0),
        gross_booking_value: parseFloat(summary.gross_booking_value || 0),
        total_platform_revenue: parseFloat(summary.total_platform_revenue || 0),
        total_service_center_payout: parseFloat(summary.total_service_center_payout || 0),
        total_distance_charges_collected: parseFloat(summary.total_distance_charges_collected || 0),
        total_emergency_charges_collected: parseFloat(summary.total_emergency_charges_collected || 0),
        total_platform_tech_fees: parseFloat(summary.total_platform_tech_fees || 0),
        currency: 'PKR',
        by_payment_method: {
          jazzcash: parseFloat(summary.jazzcash_volume || 0),
          easypaisa: parseFloat(summary.easypaisa_volume || 0),
          card: parseFloat(summary.card_volume || 0)
        }
      },
      daily_trend: dailyRows.map(d => ({
        date: d.date,
        transactions: parseInt(d.transactions || 0),
        daily_gross: parseFloat(d.daily_gross || 0),
        daily_platform_revenue: parseFloat(d.daily_platform_revenue || 0)
      }))
    };
  } catch {
    return {
      summary: {
        total_transactions: 0,
        total_volume: 0,
        total_platform_tech_fees: 0,
        currency: 'PKR',
        by_payment_method: { jazzcash: 0, easypaisa: 0, card: 0 }
      },
      daily_trend: []
    };
  }
}

async function updatePaymentStatus(id, status, metadata = {}) {
  try {
    const { rows } = await pool.query(
      `UPDATE payments 
       SET status = $1, 
           metadata = metadata || $2::jsonb,
           paid_at = CASE WHEN $1 = 'completed' AND paid_at IS NULL THEN now() ELSE paid_at END,
           updated_at = now()
       WHERE id = $3
       RETURNING *`,
      [status, JSON.stringify(metadata), id]
    );
    return rows[0] || null;
  } catch {
    return null;
  }
}

async function getPendingPaymentsForUser(userId) {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, 
              sc.name as service_center_name,
              sc.phone as service_center_phone,
              sc.address as service_center_address,
              sc.city as service_center_city,
              v.make as vehicle_make,
              v.model as vehicle_model,
              v.license_plate as vehicle_plate
       FROM payments p
       LEFT JOIN service_centers sc ON p.service_center_id = sc.id
       LEFT JOIN vehicles v ON (p.metadata->>'vehicle_id')::text = v.id::text OR (p.booking_type = 'emergency_dispatch' AND EXISTS (
         SELECT 1 FROM emergency_dispatches ed WHERE ed.id = p.booking_id AND ed.vehicle_id = v.id
       ))
       WHERE p.user_id = $1 AND p.status = 'pending'
       ORDER BY p.created_at DESC`,
      [userId]
    );
    return rows;
  } catch {
    return [];
  }
}

async function getAllPayments(limit = 50, offset = 0) {
  try {
    const countRes = await pool.query(`SELECT COUNT(*) FROM payments`);
    const total = parseInt(countRes.rows[0]?.count || 0);

    const { rows } = await pool.query(
      `SELECT p.*, 
              u.first_name, u.last_name, u.email as user_email, u.phone as user_phone,
              sc.name as service_center_name
       FROM payments p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN service_centers sc ON p.service_center_id = sc.id
       ORDER BY p.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return { payments: rows, total };
  } catch {
    return { payments: [], total: 0 };
  }
}

module.exports = {
  generateTxnId,
  calculateRevenueBreakdown,
  createPaymentRecord,
  getPaymentById,
  getPaymentByTxnId,
  getPaymentsForUser,
  getPendingPaymentsForUser,
  getPaymentsForServiceCenter,
  getAllPayments,
  getRevenueAnalytics,
  updatePaymentStatus
};
