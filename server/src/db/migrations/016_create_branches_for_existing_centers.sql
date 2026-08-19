-- Migration 016: Create Service Center Branches for Existing Service Centers
-- Date: May 25, 2026
-- Description:
--   Automatically create service_center_branches records for any service centers
--   that have location data but no corresponding branches.
--   This ensures service centers are visible in nearby search results.

-- Check if service_center_branches table exists
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_name = 'service_center_branches'
  ) THEN
    -- Create branches for service centers that don't have any
    INSERT INTO service_center_branches 
      (service_center_id, city, address, latitude, longitude, services_supported, status, availability_status, rating, operating_hours)
    SELECT 
      sc.id,
      COALESCE(sc.city, 'Unknown'),
      sc.address,
      sc.latitude,
      sc.longitude,
      COALESCE(sc.services, '{}'),
      'active',
      'open',
      0,
      '{}' ::jsonb
    FROM service_centers sc
    WHERE sc.latitude IS NOT NULL
      AND sc.longitude IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM service_center_branches scb 
        WHERE scb.service_center_id = sc.id
      )
    ON CONFLICT DO NOTHING;
    
    RAISE NOTICE 'Service center branches created for existing service centers';
  END IF;
END $$;
