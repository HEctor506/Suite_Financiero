-- 1. Agregar la columna si no existe
ALTER TABLE public.cash_flow_projections 
ADD COLUMN IF NOT EXISTS scenario_type VARCHAR(20) DEFAULT 'seguro';

-- 2. Actualizar registros nulos antes de aplicar restricciones
UPDATE public.cash_flow_projections 
SET scenario_type = 'seguro' 
WHERE scenario_type IS NULL;

-- 3. Hacer la columna NOT NULL
ALTER TABLE public.cash_flow_projections 
ALTER COLUMN scenario_type SET NOT NULL;

-- 4. Agregar la restricción de valores permitidos (usando un bloque DO para evitar el error de sintaxis)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'check_scenario_type'
    ) THEN
        ALTER TABLE public.cash_flow_projections 
        ADD CONSTRAINT check_scenario_type 
        CHECK (scenario_type IN ('seguro', 'esperado', 'actual'));
    END IF;
END $$;

-- 5. Recargar el caché de PostgREST
NOTIFY pgrst, 'reload schema';