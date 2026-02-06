-- =============================================================================
-- NUEVAS TABLAS PARA FLUJO DE CAJA DETALLADO
-- =============================================================================
-- Estas tablas almacenan los detalles mensuales del flujo de caja
-- tanto para datos reales como proyectados

-- Tabla para detalles de flujo de caja por mes (Real)
CREATE TABLE IF NOT EXISTS cash_flow_account_detail_by_month (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE NOT NULL,
    month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
    year INTEGER NOT NULL CHECK (year >= 2000 AND year <= 2100),
    scenario VARCHAR(255) NOT NULL, -- Nombre de la cuenta (ej: "Ventas contado", "Compras de inventario")
    type VARCHAR(50) NOT NULL CHECK (type IN ('ingreso', 'egreso')),
    scenario_type VARCHAR(50) NOT NULL DEFAULT 'real' CHECK (scenario_type IN ('real', 'proyectado', 'esperado')),
    monto DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, user_id, month, year, scenario, scenario_type, type)
);

-- Tabla para detalles de proyecciones de flujo de caja
CREATE TABLE IF NOT EXISTS cash_flow_account_projection_detail (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE NOT NULL,
    month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
    year INTEGER NOT NULL CHECK (year >= 2000 AND year <= 2100),
    scenario VARCHAR(255) NOT NULL, -- Nombre de la cuenta
    type VARCHAR(50) NOT NULL CHECK (type IN ('ingreso', 'egreso')),
    scenario_type VARCHAR(50) NOT NULL CHECK (scenario_type IN ('proyectado', 'esperado')),
    monto DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, user_id, month, year, scenario, scenario_type, type)
);

-- Índices para optimización
CREATE INDEX IF NOT EXISTS idx_cash_flow_detail_by_month_org_period 
    ON cash_flow_account_detail_by_month(organization_id, year, month);
    
CREATE INDEX IF NOT EXISTS idx_cash_flow_detail_by_month_scenario 
    ON cash_flow_account_detail_by_month(scenario, scenario_type);

CREATE INDEX IF NOT EXISTS idx_cash_flow_projection_detail_org_period 
    ON cash_flow_account_projection_detail(organization_id, year, month);
    
CREATE INDEX IF NOT EXISTS idx_cash_flow_projection_detail_scenario 
    ON cash_flow_account_projection_detail(scenario, scenario_type);

-- Habilitar RLS
ALTER TABLE cash_flow_account_detail_by_month ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_account_projection_detail ENABLE ROW LEVEL SECURITY;

-- Políticas de seguridad
CREATE POLICY "Users can manage own cash flow details" 
    ON cash_flow_account_detail_by_month FOR ALL 
    USING (organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    ));

CREATE POLICY "Users can manage own projection details" 
    ON cash_flow_account_projection_detail FOR ALL 
    USING (organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    ));

-- Triggers para updated_at
CREATE TRIGGER update_cash_flow_detail_by_month_updated_at 
    BEFORE UPDATE ON cash_flow_account_detail_by_month 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cash_flow_projection_detail_updated_at 
    BEFORE UPDATE ON cash_flow_account_projection_detail 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
