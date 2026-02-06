-- Added backend functionality for saving monthly and yearly cash flow data

-- Create monthly cash flow summaries table
CREATE TABLE IF NOT EXISTS monthly_cash_flow_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month >= 0 AND period_month <= 11),
    scenario_type TEXT NOT NULL CHECK (scenario_type IN ('seguro', 'esperado', 'actuals')),
    total_ingresos DECIMAL(15,2) DEFAULT 0,
    total_egresos DECIMAL(15,2) DEFAULT 0,
    net_flow DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, period_year, period_month, scenario_type)
);

-- Create yearly cash flow summaries table
CREATE TABLE IF NOT EXISTS yearly_cash_flow_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    scenario_type TEXT NOT NULL CHECK (scenario_type IN ('seguro', 'esperado', 'actuals')),
    total_ingresos DECIMAL(15,2) DEFAULT 0,
    total_egresos DECIMAL(15,2) DEFAULT 0,
    net_flow DECIMAL(15,2) DEFAULT 0,
    months_data JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, period_year, scenario_type)
);

-- Function to update monthly summaries
CREATE OR REPLACE FUNCTION update_monthly_cash_flow_summary(
    p_organization_id UUID,
    p_year INTEGER,
    p_month INTEGER,
    p_scenario_type TEXT
) RETURNS VOID AS $$
DECLARE
    v_total_ingresos DECIMAL(15,2) := 0;
    v_total_egresos DECIMAL(15,2) := 0;
    v_net_flow DECIMAL(15,2) := 0;
BEGIN
    -- Calculate totals from cash_flow_projections
    SELECT 
        COALESCE(SUM(CASE WHEN category = 'ingresos' THEN account_total ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN category = 'egresos' THEN account_total ELSE 0 END), 0)
    INTO v_total_ingresos, v_total_egresos
    FROM cash_flow_projections
    WHERE organization_id = p_organization_id
        AND period_year = p_year
        AND period_month = p_month
        AND scenario_type = p_scenario_type;
    
    v_net_flow := v_total_ingresos - v_total_egresos;
    
    -- Insert or update monthly summary
    INSERT INTO monthly_cash_flow_summaries (
        organization_id, period_year, period_month, scenario_type,
        total_ingresos, total_egresos, net_flow, updated_at
    ) VALUES (
        p_organization_id, p_year, p_month, p_scenario_type,
        v_total_ingresos, v_total_egresos, v_net_flow, NOW()
    )
    ON CONFLICT (organization_id, period_year, period_month, scenario_type)
    DO UPDATE SET
        total_ingresos = EXCLUDED.total_ingresos,
        total_egresos = EXCLUDED.total_egresos,
        net_flow = EXCLUDED.net_flow,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Function to update yearly summaries
CREATE OR REPLACE FUNCTION update_yearly_cash_flow_summary(
    p_organization_id UUID,
    p_year INTEGER,
    p_scenario_type TEXT
) RETURNS VOID AS $$
DECLARE
    v_total_ingresos DECIMAL(15,2) := 0;
    v_total_egresos DECIMAL(15,2) := 0;
    v_net_flow DECIMAL(15,2) := 0;
    v_months_data JSONB := '{}';
    v_month_record RECORD;
BEGIN
    -- Calculate yearly totals and collect monthly data
    FOR v_month_record IN
        SELECT period_month, total_ingresos, total_egresos, net_flow
        FROM monthly_cash_flow_summaries
        WHERE organization_id = p_organization_id
            AND period_year = p_year
            AND scenario_type = p_scenario_type
        ORDER BY period_month
    LOOP
        v_total_ingresos := v_total_ingresos + v_month_record.total_ingresos;
        v_total_egresos := v_total_egresos + v_month_record.total_egresos;
        
        -- Build months data JSON
        v_months_data := v_months_data || jsonb_build_object(
            v_month_record.period_month::text,
            jsonb_build_object(
                'ingresos', v_month_record.total_ingresos,
                'egresos', v_month_record.total_egresos,
                'net_flow', v_month_record.net_flow
            )
        );
    END LOOP;
    
    v_net_flow := v_total_ingresos - v_total_egresos;
    
    -- Insert or update yearly summary
    INSERT INTO yearly_cash_flow_summaries (
        organization_id, period_year, scenario_type,
        total_ingresos, total_egresos, net_flow, months_data, updated_at
    ) VALUES (
        p_organization_id, p_year, p_scenario_type,
        v_total_ingresos, v_total_egresos, v_net_flow, v_months_data, NOW()
    )
    ON CONFLICT (organization_id, period_year, scenario_type)
    DO UPDATE SET
        total_ingresos = EXCLUDED.total_ingresos,
        total_egresos = EXCLUDED.total_egresos,
        net_flow = EXCLUDED.net_flow,
        months_data = EXCLUDED.months_data,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update summaries when cash_flow_projections changes
CREATE OR REPLACE FUNCTION trigger_update_cash_flow_summaries()
RETURNS TRIGGER AS $$
BEGIN
    -- Update monthly summary for the affected period
    PERFORM update_monthly_cash_flow_summary(
        COALESCE(NEW.organization_id, OLD.organization_id),
        COALESCE(NEW.period_year, OLD.period_year),
        COALESCE(NEW.period_month, OLD.period_month),
        COALESCE(NEW.scenario_type, OLD.scenario_type)
    );
    
    -- Update yearly summary for the affected year
    PERFORM update_yearly_cash_flow_summary(
        COALESCE(NEW.organization_id, OLD.organization_id),
        COALESCE(NEW.period_year, OLD.period_year),
        COALESCE(NEW.scenario_type, OLD.scenario_type)
    );
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS cash_flow_summaries_trigger ON cash_flow_projections;
CREATE TRIGGER cash_flow_summaries_trigger
    AFTER INSERT OR UPDATE OR DELETE ON cash_flow_projections
    FOR EACH ROW
    EXECUTE FUNCTION trigger_update_cash_flow_summaries();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_monthly_summaries_org_period 
    ON monthly_cash_flow_summaries(organization_id, period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_yearly_summaries_org_year 
    ON yearly_cash_flow_summaries(organization_id, period_year);

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON monthly_cash_flow_summaries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON yearly_cash_flow_summaries TO authenticated;
