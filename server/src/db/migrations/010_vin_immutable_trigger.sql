BEGIN;

CREATE OR REPLACE FUNCTION prevent_vehicle_vin_update()
RETURNS trigger AS $$
BEGIN
  IF NEW.vin IS DISTINCT FROM OLD.vin THEN
    RAISE EXCEPTION 'VIN is immutable and cannot be changed';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_vehicle_vin_update ON vehicles;
CREATE TRIGGER trg_prevent_vehicle_vin_update
BEFORE UPDATE ON vehicles
FOR EACH ROW
EXECUTE FUNCTION prevent_vehicle_vin_update();

COMMIT;
