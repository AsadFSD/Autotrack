const { pool } = require('../config/db');
const { hasTable, hasColumn } = require('../utils/schemaCompat');
const { normalizeSpecialties } = require('../utils/reviewUtils');

function enrichServiceCenterRow(row) {
  if (!row) return row;

  let menu = [];
  if (Array.isArray(row.services_menu)) {
    menu = row.services_menu;
  } else if (typeof row.services_menu === 'string') {
    try {
      menu = JSON.parse(row.services_menu);
    } catch {}
  }

  if (Array.isArray(row.services) && row.services.some(s => typeof s === 'object' && s !== null)) {
    if (!menu || menu.length === 0) {
      menu = row.services;
    }
  }

  const defaultPrices = {
    'oil': 3500,
    'brake': 4000,
    'tyre': 2500,
    'tire': 2500,
    'diagnostic': 1500,
    'transmission': 6500,
    'ac': 3200,
    'battery': 1200,
    'alignment': 2000,
    'suspension': 5500,
    'tune': 1800,
    'inspection': 1200,
    'wash': 1500,
    'detailing': 4500,
    'hybrid': 4500,
    'electrical': 2200,
  };

  const fallbackServices = Array.isArray(row.services) && row.services.length > 0
    ? row.services
    : (Array.isArray(row.services_supported) ? row.services_supported : []);

  if ((!menu || menu.length === 0) && fallbackServices.length > 0) {
    menu = fallbackServices.map((s, idx) => {
      const name = typeof s === 'object' ? (s.name || 'Maintenance Procedure') : String(s);
      const lower = name.toLowerCase();
      let price = 2500;
      for (const [key, p] of Object.entries(defaultPrices)) {
        if (lower.includes(key)) { price = p; break; }
      }
      return {
        id: `srv-${row.id || row.service_center_id || 'sc'}-${idx}`,
        name,
        price: typeof s === 'object' && s.price ? Number(s.price) : price,
        duration: typeof s === 'object' && s.duration ? s.duration : '45 mins',
        description: typeof s === 'object' && s.description ? s.description : `${name} performed by certified technicians with genuine parts.`,
        category: 'maintenance'
      };
    });
  }

  let emergencyServices = [];
  if (Array.isArray(row.emergency_services)) {
    emergencyServices = row.emergency_services;
  } else if (typeof row.emergency_services === 'string') {
    try {
      emergencyServices = JSON.parse(row.emergency_services);
    } catch {}
  }

  const prices = (menu || [])
    .map(s => Number(s.price))
    .filter(p => !isNaN(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 1200;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 6500;

  return {
    ...row,
    services_menu: menu,
    services: menu, 
    services_supported: Array.isArray(row.services_supported)
      ? row.services_supported
      : (menu.map(s => typeof s === 'object' ? s.name : s)),
    emergency_services: emergencyServices,
    minPrice,
    maxPrice
  };
}

function deduplicateCenters(rows) {
  if (!Array.isArray(rows)) return [];
  const seen = new Set();
  const deduped = rows.filter(r => {
    if (!r) return false;
    const name = String(r.name || '').trim().toLowerCase();
    const city = String(r.city || '').trim().toLowerCase();
    const address = String(r.address || '').trim().toLowerCase();
    const scId = r.service_center_id || r.id;

    const nameCity = `${name}::${city}`;
    const nameAddress = address ? `${name}::${address}` : nameCity;
    const scIdKey = scId ? `sc_${scId}` : null;

    if (seen.has(nameCity) || seen.has(nameAddress) || (scIdKey && seen.has(scIdKey))) {
      return false;
    }

    seen.add(nameCity);
    seen.add(nameAddress);
    if (scIdKey) seen.add(scIdKey);
    return true;
  });
  return deduped.map(enrichServiceCenterRow);
}

async function findNearby({ lat, lng, km = 50, serviceType = null, specialty = null }) {
  const hasBranches = await hasTable('service_center_branches');
  if (!hasBranches) {
    const { rows } = await pool.query(
      `SELECT
         sc.id AS service_center_id,
         sc.id AS branch_id,
         sc.name,
         CASE WHEN COALESCE(sc.is_active, true) THEN 'active' ELSE 'inactive' END AS status,
         COALESCE(sc.city, '') AS city,
         sc.address,
         sc.latitude,
         sc.longitude,
         'open'::text AS availability_status,
         COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating,
         COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews,
         COALESCE(sc.services_menu, '[]'::jsonb) AS services_menu,
         COALESCE(sc.services, '{}') AS services,
         COALESCE(sc.services, '{}') AS services_supported,
         COALESCE(sc.specialties, '{}'::text[]) AS specialties,
         COALESCE(sc.emergency_dispatch_enabled, true) AS emergency_dispatch_enabled,
         COALESCE(sc.emergency_services, '[]'::jsonb) AS emergency_services,
         0::int AS max_slots,
         0::int AS booked_slots,
         0::numeric AS capacity_percent,
         '10-30 mins'::text AS estimated_wait_time,
         now() + interval '15 minutes' AS next_available_slot,
         (
           6371 * acos(
             LEAST(1, cos(radians($1)) * cos(radians(sc.latitude)) *
             cos(radians(sc.longitude) - radians($2)) +
             sin(radians($1)) * sin(radians(sc.latitude)))
           )
         ) AS distance_km
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       WHERE (sc.status = 'active' OR sc.status IS NULL)
         AND sc.latitude IS NOT NULL
         AND sc.longitude IS NOT NULL
         AND (
           6371 * acos(
             LEAST(1, cos(radians($1)) * cos(radians(sc.latitude)) *
             cos(radians(sc.longitude) - radians($2)) +
             sin(radians($1)) * sin(radians(sc.latitude)))
           )
         ) <= $3
         AND ($4::text IS NULL OR $4 = ANY(COALESCE(sc.services, '{}')))
         AND ($5::text IS NULL OR $5 = ANY(COALESCE(sc.specialties, '{}'::text[])))
       ORDER BY CASE WHEN $5::text IS NULL THEN 0 WHEN $5 = ANY(COALESCE(sc.specialties, '{}'::text[])) THEN 0 ELSE 1 END ASC, distance_km ASC, rating DESC
       LIMIT 50`,
      [lat, lng, km, serviceType, specialty]
    );
    return deduplicateCenters(rows);
  }

  const hasBranchCapacity = await hasTable('branch_capacity');

  if (hasBranchCapacity) {
    const { rows } = await pool.query(
      `SELECT
        sc.id AS service_center_id,
        sc.name,
        sc.status,
        sc.trust_level,
        scb.id AS branch_id,
        scb.city,
        scb.address,
        scb.latitude,
        scb.longitude,
        COALESCE(scb.availability_status, 'open') AS availability_status,
        COALESCE(rv.avg_rating, COALESCE(scb.rating, 0)) AS rating,
        COALESCE(rv.review_count, 0) AS total_reviews,
        COALESCE(scb.operating_hours, '{}') AS operating_hours,
        COALESCE(sc.services_menu, '[]'::jsonb) AS services_menu,
        COALESCE(sc.services, '{}') AS services,
        COALESCE(scb.services_supported, sc.services, '{}') AS services_supported,
        COALESCE(scb.specialties, sc.specialties, '{}'::text[]) AS specialties,
        COALESCE(sc.emergency_dispatch_enabled, true) AS emergency_dispatch_enabled,
        COALESCE(sc.emergency_services, '[]'::jsonb) AS emergency_services,
        COALESCE(bc.max_capacity, 0) AS max_slots,
        COALESCE(bc.current_bookings, 0) AS booked_slots,
        CASE
          WHEN COALESCE(bc.max_capacity, 0) = 0 THEN 0
          ELSE ROUND((COALESCE(bc.current_bookings, 0)::numeric / NULLIF(bc.max_capacity, 0)::numeric) * 100, 0)
        END AS capacity_percent,
        CASE
          WHEN COALESCE(bc.max_capacity, 0) = 0 THEN 'N/A'
          WHEN COALESCE(bc.current_bookings, 0) >= bc.max_capacity THEN '60-90 mins'
          WHEN COALESCE(bc.current_bookings, 0) >= (bc.max_capacity * 0.8) THEN '30-60 mins'
          ELSE '10-30 mins'
        END AS estimated_wait_time,
        (
          now() +
          CASE
            WHEN COALESCE(bc.max_capacity, 0) = 0 THEN interval '0 minutes'
            WHEN COALESCE(bc.current_bookings, 0) >= bc.max_capacity THEN interval '90 minutes'
            WHEN COALESCE(bc.current_bookings, 0) >= (bc.max_capacity * 0.8) THEN interval '45 minutes'
            ELSE interval '15 minutes'
          END
        ) AS next_available_slot,
        (
          6371 * acos(
            LEAST(1, cos(radians($1)) * cos(radians(scb.latitude)) *
            cos(radians(scb.longitude) - radians($2)) +
            sin(radians($1)) * sin(radians(scb.latitude)))
          )
        ) AS distance_km
      FROM service_center_branches scb
      INNER JOIN service_centers sc ON sc.id = scb.service_center_id
      LEFT JOIN (
        SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
        FROM reviews
        GROUP BY service_center_id
      ) rv ON rv.service_center_id = sc.id
      LEFT JOIN branch_capacity bc ON bc.branch_id = scb.id
      WHERE sc.status = 'active'
        AND scb.status = 'active'
        AND scb.latitude IS NOT NULL
        AND scb.longitude IS NOT NULL
        AND (
          6371 * acos(
            LEAST(1, cos(radians($1)) * cos(radians(scb.latitude)) *
            cos(radians(scb.longitude) - radians($2)) +
            sin(radians($1)) * sin(radians(scb.latitude)))
          )
        ) <= $3
        AND ($4::text IS NULL OR $4 = ANY(COALESCE(scb.services_supported, '{}')))
        AND ($5::text IS NULL OR $5 = ANY(COALESCE(scb.specialties, sc.specialties, '{}'::text[])))
      ORDER BY CASE WHEN $5::text IS NULL THEN 0 WHEN $5 = ANY(COALESCE(scb.specialties, sc.specialties, '{}'::text[])) THEN 0 ELSE 1 END ASC, distance_km ASC, rating DESC
      LIMIT 50`,
      [lat, lng, km, serviceType, specialty]
    );
    return deduplicateCenters(rows);
  }

  const { rows } = await pool.query(
    `SELECT
      sc.id AS service_center_id,
      sc.name,
      sc.status,
      sc.trust_level,
      scb.id AS branch_id,
      scb.city,
      scb.address,
      scb.latitude,
      scb.longitude,
      COALESCE(scb.availability_status, 'open') AS availability_status,
      COALESCE(rv.avg_rating, COALESCE(scb.rating, 0)) AS rating,
      COALESCE(rv.review_count, 0) AS total_reviews,
      COALESCE(scb.operating_hours, '{}') AS operating_hours,
      COALESCE(sc.services_menu, '[]'::jsonb) AS services_menu,
      COALESCE(sc.services, '{}') AS services,
      COALESCE(scb.services_supported, sc.services, '{}') AS services_supported,
      COALESCE(scb.specialties, sc.specialties, '{}'::text[]) AS specialties,
      COALESCE(sc.emergency_dispatch_enabled, true) AS emergency_dispatch_enabled,
      COALESCE(sc.emergency_services, '[]'::jsonb) AS emergency_services,
      0 AS max_slots,
      0 AS booked_slots,
      0 AS capacity_percent,
      '10-30 mins'::text AS estimated_wait_time,
      now() + interval '15 minutes' AS next_available_slot,
      (
        6371 * acos(
          LEAST(1, cos(radians($1)) * cos(radians(scb.latitude)) *
          cos(radians(scb.longitude) - radians($2)) +
          sin(radians($1)) * sin(radians(scb.latitude)))
        )
      ) AS distance_km
    FROM service_center_branches scb
    INNER JOIN service_centers sc ON sc.id = scb.service_center_id
    LEFT JOIN (
      SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
      FROM reviews
      GROUP BY service_center_id
    ) rv ON rv.service_center_id = sc.id
    WHERE sc.status = 'active'
      AND scb.status = 'active'
      AND scb.latitude IS NOT NULL
      AND scb.longitude IS NOT NULL
      AND (
        6371 * acos(
          LEAST(1, cos(radians($1)) * cos(radians(scb.latitude)) *
          cos(radians(scb.longitude) - radians($2)) +
          sin(radians($1)) * sin(radians(scb.latitude)))
        )
      ) <= $3
      AND ($4::text IS NULL OR $4 = ANY(COALESCE(scb.services_supported, '{}')))
      AND ($5::text IS NULL OR $5 = ANY(COALESCE(scb.specialties, sc.specialties, '{}'::text[])))
    ORDER BY CASE WHEN $5::text IS NULL THEN 0 WHEN $5 = ANY(COALESCE(scb.specialties, sc.specialties, '{}'::text[])) THEN 0 ELSE 1 END ASC, distance_km ASC, rating DESC
    LIMIT 50`,
    [lat, lng, km, serviceType, specialty]
  );
  return deduplicateCenters(rows);
}

async function findByCity(city, limit = 20) {
  const rawCity = String(city || '').trim();
  const cleanedCity = rawCity
    .replace(/\b(city\s+tehsil|cantonment\s+tehsil|cantt\s+tehsil|saddar\s+tehsil|tehsil|taluka|district|division|cantonment|cantt|capital\s+territory)\b/gi, '')
    .trim() || rawCity;

  const hasBranches = await hasTable('service_center_branches');
  if (!hasBranches) {
    const { rows } = await pool.query(
      `SELECT
         sc.id AS service_center_id,
         sc.id AS branch_id,
         sc.name,
         CASE WHEN COALESCE(sc.is_active, true) THEN 'active' ELSE 'inactive' END AS status,
         COALESCE(sc.city, '') AS city,
         sc.address,
         sc.latitude,
         sc.longitude,
         'open'::text AS availability_status,
         COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating,
         COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews,
         COALESCE(sc.services_menu, '[]'::jsonb) AS services_menu,
         COALESCE(sc.services, '{}') AS services,
         COALESCE(sc.services, '{}') AS services_supported,
         COALESCE(sc.specialties, '{}'::text[]) AS specialties,
         COALESCE(sc.emergency_dispatch_enabled, true) AS emergency_dispatch_enabled,
         COALESCE(sc.emergency_services, '[]'::jsonb) AS emergency_services,
         0 AS distance_km
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       WHERE (sc.status = 'active' OR sc.status IS NULL)
         AND (
           lower(sc.city) = lower($1)
           OR lower(sc.city) = lower($3)
           OR lower($1) LIKE '%' || lower(sc.city) || '%'
           OR lower(sc.city) LIKE '%' || lower($3) || '%'
         )
       ORDER BY rating DESC, sc.name ASC
       LIMIT $2`,
      [rawCity, limit, cleanedCity]
    );
    return deduplicateCenters(rows);
  }

  const { rows } = await pool.query(
    `SELECT
      sc.id AS service_center_id,
      sc.name,
      sc.status,
      sc.trust_level,
      scb.id AS branch_id,
      scb.city,
      scb.address,
      scb.latitude,
      scb.longitude,
      COALESCE(scb.availability_status, 'open') AS availability_status,
      COALESCE(rv.avg_rating, COALESCE(scb.rating, 0)) AS rating,
      COALESCE(rv.review_count, 0) AS total_reviews,
      COALESCE(sc.services_menu, '[]'::jsonb) AS services_menu,
      COALESCE(sc.services, '{}') AS services,
      COALESCE(scb.services_supported, sc.services, '{}') AS services_supported,
      COALESCE(scb.specialties, sc.specialties, '{}'::text[]) AS specialties,
      COALESCE(sc.emergency_dispatch_enabled, true) AS emergency_dispatch_enabled,
      COALESCE(sc.emergency_services, '[]'::jsonb) AS emergency_services,
      0 AS distance_km
    FROM service_center_branches scb
    INNER JOIN service_centers sc ON sc.id = scb.service_center_id
    LEFT JOIN (
      SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
      FROM reviews
      GROUP BY service_center_id
    ) rv ON rv.service_center_id = sc.id
    WHERE sc.status = 'active' AND scb.status = 'active'
      AND (
        lower(COALESCE(scb.city, sc.city)) = lower($1)
        OR lower(COALESCE(scb.city, sc.city)) = lower($3)
        OR lower($1) LIKE '%' || lower(COALESCE(scb.city, sc.city)) || '%'
        OR lower(COALESCE(scb.city, sc.city)) LIKE '%' || lower($3) || '%'
      )
    ORDER BY COALESCE(rv.avg_rating, COALESCE(scb.rating, 0)) DESC, sc.name ASC
    LIMIT $2`,
    [rawCity, limit, cleanedCity]
  );
  return deduplicateCenters(rows);
}

async function findById(id) {
  const hasBranches = await hasTable('service_center_branches');
  if (!hasBranches) {
    const { rows } = await pool.query(
      `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       WHERE sc.id = $1`,
      [id]
    );
    return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
  }
  const { rows } = await pool.query(
    `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews, json_agg(scb.* ORDER BY scb.city) FILTER (WHERE scb.id IS NOT NULL) AS branches
     FROM service_centers sc
     LEFT JOIN (
       SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
       FROM reviews
       GROUP BY service_center_id
     ) rv ON rv.service_center_id = sc.id
     LEFT JOIN service_center_branches scb ON scb.service_center_id = sc.id
     WHERE sc.id = $1
     GROUP BY sc.id, rv.avg_rating, rv.review_count`,
    [id]
  );
  return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
}

async function findByOwner(userId) {
  const hasMembers = await hasTable('service_center_members');
  const hasOwnerUserId = await hasColumn('service_centers', 'owner_user_id');

  if (!hasMembers && hasOwnerUserId) {
    const { rows } = await pool.query(
      `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       WHERE sc.owner_user_id = $1
       ORDER BY sc.created_at ASC LIMIT 1`,
      [userId]
    );
    return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
  }

  const query = hasOwnerUserId
    ? `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       LEFT JOIN service_center_members scm ON scm.service_center_id = sc.id
       WHERE (sc.owner_user_id = $1 OR scm.user_id = $1)
       ORDER BY (CASE WHEN sc.owner_user_id = $1 THEN 0 ELSE 1 END) ASC, sc.created_at ASC
       LIMIT 1`
    : `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       LEFT JOIN service_center_members scm ON scm.service_center_id = sc.id
       WHERE scm.user_id = $1
       ORDER BY scm.created_at ASC
       LIMIT 1`;

  const { rows } = await pool.query(query, [userId]);
  return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
}

async function listAll(limit = 100, offset = 0) {
  const hasBranches = await hasTable('service_center_branches');
  if (!hasBranches) {
    const { rows } = await pool.query(
      `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews
       FROM service_centers sc
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       WHERE status = 'active' OR status IS NULL
       ORDER BY name
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return deduplicateCenters(rows);
  }
  const { rows } = await pool.query(
    `SELECT sc.*, COALESCE(rv.avg_rating, COALESCE(sc.rating, 0)) AS rating, COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0)) AS total_reviews, COUNT(scb.id)::int AS branch_count
     FROM service_centers sc
     LEFT JOIN (
       SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
       FROM reviews
       GROUP BY service_center_id
     ) rv ON rv.service_center_id = sc.id
     LEFT JOIN service_center_branches scb ON scb.service_center_id = sc.id
     WHERE sc.status = 'active'
     GROUP BY sc.id, rv.avg_rating, rv.review_count
     ORDER BY sc.name
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return deduplicateCenters(rows);
}

async function listCities() {
  const hasBranches = await hasTable('service_center_branches');
  if (hasBranches) {
    const { rows } = await pool.query(
      `SELECT DISTINCT trim(city) AS city FROM (
        SELECT city FROM service_centers WHERE city IS NOT NULL AND trim(city) != '' AND (status = 'active' OR status IS NULL)
        UNION
        SELECT city FROM service_center_branches WHERE city IS NOT NULL AND trim(city) != '' AND status = 'active'
      ) sub
      ORDER BY city ASC`
    );
    return rows.map(r => r.city).filter(Boolean);
  }
  const { rows } = await pool.query(
    `SELECT DISTINCT trim(city) AS city FROM service_centers WHERE city IS NOT NULL AND trim(city) != '' AND (status = 'active' OR status IS NULL) ORDER BY city ASC`
  );
  return rows.map(r => r.city).filter(Boolean);
}

async function addReview(id, rating) {
  const { rows } = await pool.query(
    `UPDATE service_centers
     SET rating = ROUND(((COALESCE(rating,0) + $2) / 2)::numeric, 2)
     WHERE id = $1
     RETURNING *`,
    [id, rating]
  );
  return rows[0] || null;
}

function calculateReviewAggregate(reviews = []) {
  const reviewCount = reviews.length;
  const averageRating = reviewCount
    ? Number((reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviewCount).toFixed(2))
    : 0;
  return { averageRating, reviewCount };
}

async function refreshServiceCenterReviewStats(serviceCenterId) {
  const { rows } = await pool.query(
    `SELECT ROUND(AVG(rating::numeric), 2) AS average_rating, COUNT(*)::int AS review_count
     FROM reviews
     WHERE service_center_id = $1`,
    [serviceCenterId]
  );
  const averageRating = Number(rows[0]?.average_rating ?? 0);
  const reviewCount = Number(rows[0]?.review_count ?? 0);
  await pool.query(
    `UPDATE service_centers
     SET rating = $2, total_reviews = $3
     WHERE id = $1`,
    [serviceCenterId, averageRating, reviewCount]
  );
  return { averageRating, reviewCount };
}

async function submitReview({ serviceCenterId, ownerId, serviceRecordId = null, rating, comment = null }) {
  const normalizedRating = parseInt(rating, 10);
  if (!Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5) {
    throw new Error('rating must be 1-5');
  }

  const hasOwnerCol = await hasColumn('vehicles', 'current_owner_id');
  const ownerColumn = hasOwnerCol ? 'current_owner_id' : 'owner_id';

  const { rows: centerRows } = await pool.query('SELECT id FROM service_centers WHERE id = $1', [serviceCenterId]);
  if (!centerRows[0]) {
    throw new Error('Service center not found');
  }

  let eligibleRecord = null;
  if (serviceRecordId) {
    const { rows: recordRows } = await pool.query(
      `SELECT sr.id
       FROM service_records sr
       INNER JOIN vehicles v ON v.id = sr.vehicle_id
       WHERE sr.id = $1 AND sr.service_center_id = $2 AND v.${ownerColumn} = $3`,
      [serviceRecordId, serviceCenterId, ownerId]
    );
    eligibleRecord = recordRows[0] || null;
  } else {
    const { rows: recordRows } = await pool.query(
      `SELECT sr.id
       FROM service_records sr
       INNER JOIN vehicles v ON v.id = sr.vehicle_id
       WHERE sr.service_center_id = $1 AND v.${ownerColumn} = $2
       ORDER BY sr.created_at DESC
       LIMIT 1`,
      [serviceCenterId, ownerId]
    );
    eligibleRecord = recordRows[0] || null;
  }

  const { rows: existingRows } = await pool.query(
    `SELECT id FROM reviews WHERE service_center_id = $1 AND owner_id = $2 ${eligibleRecord ? 'AND service_record_id = $3' : 'AND service_record_id IS NULL'}`,
    eligibleRecord ? [serviceCenterId, ownerId, eligibleRecord.id] : [serviceCenterId, ownerId]
  );
  if (existingRows[0]) {
    throw new Error('You already reviewed this service center');
  }

  const { rows } = await pool.query(
    `INSERT INTO reviews (service_center_id, owner_id, service_record_id, rating, comment)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [serviceCenterId, ownerId, eligibleRecord?.id || null, normalizedRating, comment || null]
  );

  await refreshServiceCenterReviewStats(serviceCenterId);
  return rows[0] || null;
}

async function createCenter(data) {
  const hasStatus = await hasColumn('service_centers', 'status');
  const hasTrust = await hasColumn('service_centers', 'trust_level');
  const hasOwnerUserId = await hasColumn('service_centers', 'owner_user_id');
  const hasLegacyGeo = await hasColumn('service_centers', 'city');
  const hasHours = await hasColumn('service_centers', 'opening_time');
  const {
    name, city = null, address = null, phone = null,
    latitude = null, longitude = null, services = [], specialties = [],
    owner_user_id = null, opening_time = '08:00:00', closing_time = '18:00:00', is_open = true,
    status = 'active'
  } = data;
  let rows;
  if (hasLegacyGeo) {
    if (hasOwnerUserId) {
      if (hasHours) {
        ({ rows } = await pool.query(
          `INSERT INTO service_centers
             (name, city, address, phone, latitude, longitude, services, specialties, status, owner_user_id, opening_time, closing_time, is_open)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           RETURNING *`,
          [name, city || 'Unknown', address, phone, latitude, longitude, services, normalizeSpecialties(specialties), status, owner_user_id, opening_time, closing_time, is_open]
        ));
      } else {
        ({ rows } = await pool.query(
          `INSERT INTO service_centers
             (name, city, address, phone, latitude, longitude, services, specialties, status, owner_user_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING *`,
          [name, city || 'Unknown', address, phone, latitude, longitude, services, normalizeSpecialties(specialties), status, owner_user_id]
        ));
      }
    } else {
      ({ rows } = await pool.query(
        `INSERT INTO service_centers
           (name, city, address, phone, latitude, longitude, services, specialties, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [name, city || 'Unknown', address, phone, latitude, longitude, services, normalizeSpecialties(specialties), status]
      ));
    }
  } else {
    const cols = ['name'];
    const vals = ['$1'];
    const params = [name];
    let idx = 2;
    if (hasStatus) {
      cols.push('status'); vals.push(`$${idx++}`); params.push(status);
    }
    if (hasTrust) {
      cols.push('trust_level'); vals.push(`$${idx++}`); params.push('medium');
    }
    if (hasOwnerUserId) {
      cols.push('owner_user_id'); vals.push(`$${idx++}`); params.push(owner_user_id);
    }
    cols.push('created_at'); vals.push('now()');

    ({ rows } = await pool.query(
      `INSERT INTO service_centers (${cols.join(', ')}) VALUES (${vals.join(', ')}) RETURNING *`,
      params
    ));
  }
  return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
}

async function updateCenter(id, updates) {
  const allowed = [
    'name', 'status', 'trust_level', 'city', 'address', 'phone',
    'latitude', 'longitude', 'services', 'services_menu', 'specialties',
    'opening_time', 'closing_time', 'is_open',
    'emergency_dispatch_enabled', 'emergency_services'
  ];

  if (Array.isArray(updates.services) && updates.services.some(s => typeof s === 'object')) {
    if (!updates.services_menu) {
      updates.services_menu = JSON.stringify(updates.services);
    }
    updates.services = updates.services.map(s => typeof s === 'object' ? (s.name || 'Service') : String(s));
  } else if (Array.isArray(updates.services_menu)) {
    updates.services_menu = JSON.stringify(updates.services_menu);
  }

  if (Array.isArray(updates.emergency_services) || (typeof updates.emergency_services === 'object' && updates.emergency_services !== null && typeof updates.emergency_services !== 'string')) {
    updates.emergency_services = JSON.stringify(updates.emergency_services);
  }

  const fields = []; const params = []; let idx = 1;
  for (const key of allowed) {
    if (updates[key] !== undefined && await hasColumn('service_centers', key)) {
      const value = key === 'specialties' ? normalizeSpecialties(updates[key]) : updates[key];
      fields.push(`${key} = $${idx++}`);
      params.push(value);
    }
  }
  if (!fields.length) return findById(id);
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE service_centers SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, params
  );

  if ((updates.latitude !== undefined || updates.longitude !== undefined) && await hasTable('service_center_branches')) {
    try {
      const { rows: branchRows } = await pool.query(
        `SELECT id FROM service_center_branches WHERE service_center_id = $1 LIMIT 1`,
        [id]
      );

      if (branchRows.length === 0) {
        const sc = rows[0];
        await pool.query(
          `INSERT INTO service_center_branches (service_center_id, city, address, latitude, longitude, services_supported, status, availability_status, rating, operating_hours)
           VALUES ($1, $2, $3, $4, $5, $6, 'active', 'open', 0, '{}')
           ON CONFLICT DO NOTHING`,
          [id, sc.city, sc.address, sc.latitude, sc.longitude, sc.services || []]
        );
      } else {
        const branchUpdates = [];
        const syncParams = [];
        let paramIdx = 1;
        
        if (updates.latitude !== undefined) {
          branchUpdates.push(`latitude = $${paramIdx++}`);
          syncParams.push(updates.latitude);
        }
        if (updates.longitude !== undefined) {
          branchUpdates.push(`longitude = $${paramIdx++}`);
          syncParams.push(updates.longitude);
        }
        if (updates.name !== undefined && await hasColumn('service_center_branches', 'name')) {
          branchUpdates.push(`name = $${paramIdx++}`);
          syncParams.push(updates.name);
        }
        if (updates.phone !== undefined && await hasColumn('service_center_branches', 'phone')) {
          branchUpdates.push(`phone = $${paramIdx++}`);
          syncParams.push(updates.phone);
        }
        if (updates.city !== undefined) {
          branchUpdates.push(`city = $${paramIdx++}`);
          syncParams.push(updates.city);
        }
        if (updates.address !== undefined) {
          branchUpdates.push(`address = $${paramIdx++}`);
          syncParams.push(updates.address);
        }
        if (updates.services !== undefined) {
          branchUpdates.push(`services_supported = $${paramIdx++}`);
          syncParams.push(updates.services || []);
        }
        
        if (branchUpdates.length > 0) {
          branchUpdates.push(`updated_at = now()`);
          syncParams.push(id);
          
          await pool.query(
            `UPDATE service_center_branches SET ${branchUpdates.join(', ')} WHERE service_center_id = $${paramIdx}`,
            syncParams
          );
        }
      }
    } catch (err) {
      console.error('Error syncing location to branches:', err);
    }
  }

  return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
}


async function getServiceCenterById(id) {
  return findById(id);
}

async function listServiceCenters(status = null, limit = 50, offset = 0) {
  let query = 'SELECT * FROM service_centers WHERE 1=1';
  const params = [];
  let idx = 1;
  
  if (status) {
    query += ` AND status = $${idx++}`;
    params.push(status);
  }
  
  query += ` ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`;
  params.push(limit, offset);
  
  const { rows } = await pool.query(query, params);
  return rows.map(enrichServiceCenterRow);
}

async function createServiceCenter(data) {
  const { name, status = 'active', trust_level = 'medium' } = data;
  const { rows } = await pool.query(
    `INSERT INTO service_centers (name, status, trust_level, created_at)
     VALUES ($1, $2, $3, now())
     RETURNING *`,
    [name, status, trust_level]
  );
  return rows[0] ? enrichServiceCenterRow(rows[0]) : null;
}

async function updateServiceCenter(id, updates) {
  return updateCenter(id, updates);
}

async function suspendServiceCenter(id) {
  const { rows } = await pool.query(
    `UPDATE service_centers SET status = 'suspended' WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function activateServiceCenter(id) {
  const { rows } = await pool.query(
    `UPDATE service_centers SET status = 'active' WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function deleteServiceCenter(id) {
  await pool.query(
    `DELETE FROM service_centers WHERE id = $1`,
    [id]
  );
  return true;
}

module.exports = { calculateReviewAggregate, findNearby, findByCity, findById, findByOwner, listAll, listCities, addReview, submitReview, createCenter, updateCenter, getServiceCenterById, listServiceCenters, createServiceCenter, updateServiceCenter, suspendServiceCenter, activateServiceCenter, deleteServiceCenter };
