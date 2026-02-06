-- Add scenario_type column to cash_flow_projections table
ALTER TABLE cash_flow_projections 
ADD COLUMN IF NOT EXISTS scenario_type VARCHAR(20) DEFAULT 'seguro';

-- Add check constraint to ensure valid scenario types
ALTER TABLE cash_flow_projections 
ADD CONSTRAINT IF NOT EXISTS check_scenario_type 
CHECK (scenario_type IN ('seguro', 'esperado', 'actual'));

-- Update any existing records to have a default scenario_type
UPDATE cash_flow_projections 
SET scenario_type = 'seguro' 
WHERE scenario_type IS NULL;

-- Make the column NOT NULL after setting defaults
ALTER TABLE cash_flow_projections 
ALTER COLUMN scenario_type SET NOT NULL;
