-- Add payload column to notifications table if it doesn't exist
ALTER TABLE notifications 
ADD COLUMN IF NOT EXISTS payload JSONB DEFAULT '{}'::jsonb;

-- Update existing rows to have empty object payload if NULL
UPDATE notifications 
SET payload = '{}'::jsonb 
WHERE payload IS NULL;
