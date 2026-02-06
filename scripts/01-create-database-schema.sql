-- =============================================================================
-- ESQUEMA DE BASE DE DATOS PARA INDUCOM ANALYTICS
-- =============================================================================
-- Este script crea todas las tablas necesarias para la aplicación financiera
-- Incluye gestión de usuarios, estados financieros, flujo de caja y configuración

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- TABLAS DE USUARIOS Y ORGANIZACIONES
-- =============================================================================

-- Tabla de organizaciones/empresas
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    industry VARCHAR(100),
    country VARCHAR(100),
    currency VARCHAR(10) DEFAULT 'USD',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de perfiles de usuario (extiende auth.users de Supabase)
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    full_name VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(50),
    position VARCHAR(100),
    department VARCHAR(100),
    avatar_url TEXT,
    locale VARCHAR(10) DEFAULT 'es',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- TABLAS DE ESTADOS FINANCIEROS
-- =============================================================================

-- Tabla principal de estados financieros
CREATE TABLE financial_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    period_month INTEGER, -- NULL para datos anuales
    statement_type VARCHAR(50) NOT NULL, -- 'income_statement', 'balance_sheet'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, period_year, period_month, statement_type)
);

-- Tabla de estado de resultados
CREATE TABLE income_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    financial_statement_id UUID REFERENCES financial_statements(id) ON DELETE CASCADE,
    
    -- Ingresos
    revenue DECIMAL(15,2) DEFAULT 0,
    returns_allowances DECIMAL(15,2) DEFAULT 0,
    other_income DECIMAL(15,2) DEFAULT 0,
    
    -- Costos y gastos operativos
    cogs DECIMAL(15,2) DEFAULT 0,
    selling_expenses DECIMAL(15,2) DEFAULT 0,
    admin_general_expenses DECIMAL(15,2) DEFAULT 0,
    r_and_d DECIMAL(15,2) DEFAULT 0,
    depreciation_amortization DECIMAL(15,2) DEFAULT 0,
    other_operating_expenses DECIMAL(15,2) DEFAULT 0,
    
    -- Gastos no operativos
    interest_expense DECIMAL(15,2) DEFAULT 0,
    other_non_operating DECIMAL(15,2) DEFAULT 0,
    taxes DECIMAL(15,2) DEFAULT 0,
    
    -- Campos calculados
    operating_income DECIMAL(15,2) DEFAULT 0,
    ebt DECIMAL(15,2) DEFAULT 0,
    net_income DECIMAL(15,2) DEFAULT 0,
    
    -- Campos adicionales
    capex DECIMAL(15,2) DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de balance general
CREATE TABLE balance_sheets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    financial_statement_id UUID REFERENCES financial_statements(id) ON DELETE CASCADE,
    
    -- Activos corrientes
    cash DECIMAL(15,2) DEFAULT 0,
    accounts_receivable DECIMAL(15,2) DEFAULT 0,
    inventory DECIMAL(15,2) DEFAULT 0,
    other_current_assets DECIMAL(15,2) DEFAULT 0,
    total_current_assets DECIMAL(15,2) DEFAULT 0,
    
    -- Activos no corrientes
    ppe_net DECIMAL(15,2) DEFAULT 0,
    intangible_assets DECIMAL(15,2) DEFAULT 0,
    other_non_current_assets DECIMAL(15,2) DEFAULT 0,
    total_assets DECIMAL(15,2) DEFAULT 0,
    
    -- Pasivos corrientes
    accounts_payable DECIMAL(15,2) DEFAULT 0,
    short_term_debt DECIMAL(15,2) DEFAULT 0,
    other_current_liabilities DECIMAL(15,2) DEFAULT 0,
    total_current_liabilities DECIMAL(15,2) DEFAULT 0,
    
    -- Pasivos no corrientes
    long_term_debt DECIMAL(15,2) DEFAULT 0,
    other_non_current_liabilities DECIMAL(15,2) DEFAULT 0,
    total_liabilities DECIMAL(15,2) DEFAULT 0,
    
    -- Patrimonio
    common_equity DECIMAL(15,2) DEFAULT 0,
    retained_earnings DECIMAL(15,2) DEFAULT 0,
    other_equity DECIMAL(15,2) DEFAULT 0,
    total_equity DECIMAL(15,2) DEFAULT 0,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de líneas personalizadas para estados financieros
CREATE TABLE custom_financial_lines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    financial_statement_id UUID REFERENCES financial_statements(id) ON DELETE CASCADE,
    statement_type VARCHAR(50) NOT NULL, -- 'income_statement', 'balance_sheet'
    category VARCHAR(100) NOT NULL, -- 'assets', 'liabilities', 'equity', 'income', 'expense'
    name VARCHAR(255) NOT NULL,
    value DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- TABLAS DE FLUJO DE CAJA
-- =============================================================================

-- Tabla principal de proyecciones de flujo de caja
CREATE TABLE cash_flow_projections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL,
    projection_type VARCHAR(50) NOT NULL, -- 'seguro', 'esperado', 'actual'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, period_year, period_month, projection_type)
);

-- Tabla de cuentas de flujo de caja
CREATE TABLE cash_flow_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cash_flow_projection_id UUID REFERENCES cash_flow_projections(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL, -- 'ingresos', 'egresos'
    account_name VARCHAR(255) NOT NULL,
    total_amount DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de detalles de cuentas de flujo de caja
CREATE TABLE cash_flow_account_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cash_flow_account_id UUID REFERENCES cash_flow_accounts(id) ON DELETE CASCADE,
    description VARCHAR(255) NOT NULL,
    amount DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de bancos
CREATE TABLE banks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    balance DECIMAL(15,2) DEFAULT 0,
    color VARCHAR(7) DEFAULT '#00005b', -- Color hex para gráficos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de listas de cuentas predeterminadas
CREATE TABLE account_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL, -- 'ingresos', 'egresos'
    account_name VARCHAR(255) NOT NULL,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- ÍNDICES PARA OPTIMIZACIÓN
-- =============================================================================

-- Índices para consultas frecuentes
CREATE INDEX idx_user_profiles_organization ON user_profiles(organization_id);
CREATE INDEX idx_financial_statements_org_period ON financial_statements(organization_id, period_year, period_month);
CREATE INDEX idx_cash_flow_projections_org_period ON cash_flow_projections(organization_id, period_year, period_month);
CREATE INDEX idx_cash_flow_accounts_projection ON cash_flow_accounts(cash_flow_projection_id);
CREATE INDEX idx_cash_flow_details_account ON cash_flow_account_details(cash_flow_account_id);

-- =============================================================================
-- POLÍTICAS DE SEGURIDAD RLS (Row Level Security)
-- =============================================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE balance_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_financial_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_projections ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_account_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_templates ENABLE ROW LEVEL SECURITY;

-- Políticas para user_profiles
CREATE POLICY "Users can view own profile" ON user_profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON user_profiles FOR UPDATE USING (auth.uid() = id);

-- Políticas para organizations (usuarios pueden ver su organización)
CREATE POLICY "Users can view own organization" ON organizations FOR SELECT 
USING (id IN (SELECT organization_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas para financial_statements (usuarios pueden ver datos de su organización)
CREATE POLICY "Users can manage financial statements" ON financial_statements FOR ALL 
USING (organization_id IN (SELECT organization_id FROM user_profiles WHERE id = auth.uid()));

-- Políticas similares para todas las tablas relacionadas
CREATE POLICY "Users can manage income statements" ON income_statements FOR ALL 
USING (financial_statement_id IN (
    SELECT id FROM financial_statements WHERE organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    )
));

CREATE POLICY "Users can manage balance sheets" ON balance_sheets FOR ALL 
USING (financial_statement_id IN (
    SELECT id FROM financial_statements WHERE organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    )
));

CREATE POLICY "Users can manage custom lines" ON custom_financial_lines FOR ALL 
USING (financial_statement_id IN (
    SELECT id FROM financial_statements WHERE organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    )
));

CREATE POLICY "Users can manage cash flow projections" ON cash_flow_projections FOR ALL 
USING (organization_id IN (SELECT organization_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage cash flow accounts" ON cash_flow_accounts FOR ALL 
USING (cash_flow_projection_id IN (
    SELECT id FROM cash_flow_projections WHERE organization_id IN (
        SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    )
));

CREATE POLICY "Users can manage cash flow details" ON cash_flow_account_details FOR ALL 
USING (cash_flow_account_id IN (
    SELECT id FROM cash_flow_accounts WHERE cash_flow_projection_id IN (
        SELECT id FROM cash_flow_projections WHERE organization_id IN (
            SELECT organization_id FROM user_profiles WHERE id = auth.uid()
        )
    )
));

CREATE POLICY "Users can manage banks" ON banks FOR ALL 
USING (organization_id IN (SELECT organization_id FROM user_profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage account templates" ON account_templates FOR ALL 
USING (organization_id IN (SELECT organization_id FROM user_profiles WHERE id = auth.uid()));

-- =============================================================================
-- FUNCIONES Y TRIGGERS
-- =============================================================================

-- Función para actualizar timestamp de updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para actualizar updated_at automáticamente
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON user_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_financial_statements_updated_at BEFORE UPDATE ON financial_statements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_income_statements_updated_at BEFORE UPDATE ON income_statements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_balance_sheets_updated_at BEFORE UPDATE ON balance_sheets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_custom_financial_lines_updated_at BEFORE UPDATE ON custom_financial_lines FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_cash_flow_projections_updated_at BEFORE UPDATE ON cash_flow_projections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_cash_flow_accounts_updated_at BEFORE UPDATE ON cash_flow_accounts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_cash_flow_account_details_updated_at BEFORE UPDATE ON cash_flow_account_details FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_banks_updated_at BEFORE UPDATE ON banks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_account_templates_updated_at BEFORE UPDATE ON account_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
