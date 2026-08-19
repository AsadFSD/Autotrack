-- Migration 004: Service Centers table with geolocation
BEGIN;

CREATE TABLE IF NOT EXISTS service_centers (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  city            TEXT NOT NULL,
  address         TEXT,
  phone           TEXT,
  email           TEXT,
  latitude        DOUBLE PRECISION,
  longitude       DOUBLE PRECISION,
  services        TEXT[]  DEFAULT '{}',
  rating          FLOAT   DEFAULT 0,
  total_reviews   INT     DEFAULT 0,
  is_active       BOOLEAN DEFAULT true,
  owner_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_centers_city    ON service_centers (city);
CREATE INDEX IF NOT EXISTS idx_service_centers_coords  ON service_centers (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_service_centers_active  ON service_centers (is_active);

-- Add geo-search function (Haversine in SQL)
CREATE OR REPLACE FUNCTION nearby_service_centers(
  p_lat   DOUBLE PRECISION,
  p_lng   DOUBLE PRECISION,
  p_km    DOUBLE PRECISION DEFAULT 50
)
RETURNS TABLE (
  id UUID, name TEXT, city TEXT, address TEXT, phone TEXT, email TEXT,
  latitude DOUBLE PRECISION, longitude DOUBLE PRECISION,
  services TEXT[], rating FLOAT, total_reviews INT,
  distance_km DOUBLE PRECISION
) LANGUAGE sql STABLE AS $$
  SELECT
    s.id, s.name, s.city, s.address, s.phone, s.email,
    s.latitude, s.longitude, s.services, s.rating, s.total_reviews,
    (6371 * acos(
      LEAST(1, cos(radians(p_lat)) * cos(radians(s.latitude)) *
      cos(radians(s.longitude) - radians(p_lng)) +
      sin(radians(p_lat)) * sin(radians(s.latitude)))
    )) AS distance_km
  FROM service_centers s
  WHERE s.is_active = true
    AND s.latitude IS NOT NULL
    AND s.longitude IS NOT NULL
    AND (6371 * acos(
      LEAST(1, cos(radians(p_lat)) * cos(radians(s.latitude)) *
      cos(radians(s.longitude) - radians(p_lng)) +
      sin(radians(p_lat)) * sin(radians(s.latitude)))
    )) <= p_km
  ORDER BY distance_km ASC
  LIMIT 30;
$$;

COMMIT;
