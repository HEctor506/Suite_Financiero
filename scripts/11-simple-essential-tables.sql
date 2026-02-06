-- =====================================================
-- SCRIPT SIMPLIFICADO - SOLO TABLAS ESENCIALES
-- =====================================================

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Limpiar tablas existentes
DROP TABLE IF EXISTS cash_flow_projections CASCADE;
DROP TABLE IF EXISTS cash_flow_categories CASCADE;
DROP TABLE IF EXISTS bank_accounts CASCADE;
DROP TABLE IF EXISTS user_profiles CASCADE;
DROP TABLE IF EXISTS organizations CASCADE;

-- =====================================================
-- CREAR TABLAS BÁSICAS
-- =====================================================

-- Tabla de organizaciones
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    currency VARCHAR(10) DEFAULT 'USD',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de perfiles de usuario
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    role VARCHAR(50) DEFAULT 'admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id)
);

-- Tabla de cuentas bancarias
CREATE TABLE bank_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    initial_balance DECIMAL(15,2) DEFAULT 0,
    color VARCHAR(7) DEFAULT '#3B82F6',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(organization_id, name)
);

-- Tabla de categorías de flujo de caja
CREATE TABLE cash_flow_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('income', 'expense')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(organization_id, name, type)
);

-- Tabla de proyecciones de flujo de caja
CREATE TABLE cash_flow_projections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES cash_flow_categories(id) ON DELETE CASCADE,
    scenario VARCHAR(20) NOT NULL CHECK (scenario IN ('conservative', 'expected', 'optimistic')),
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(organization_id, category_id, scenario, period_year, period_month)
);

-- =====================================================
-- DESHABILITAR RLS TEMPORALMENTE
-- =====================================================

ALTER TABLE organizations DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE bank_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE cash_flow_projections DISABLE ROW LEVEL SECURITY;

-- =====================================================
-- INSERTAR DATOS BÁSICOS
-- =====================================================

-- Crear organización por defecto
INSERT INTO organizations (id, name, description)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Mi Organización',
    'Organización principal para análisis financiero'
);

-- Crear categorías básicas
INSERT INTO cash_flow_categories (organization_id, name, type) VALUES
('00000000-0000-0000-0000-000000000001', 'Ventas', 'income'),
('00000000-0000-0000-0000-000000000001', 'Servicios', 'income'),
('00000000-0000-0000-0000-000000000001', 'Salarios', 'expense'),
('00000000-0000-0000-0000-000000000001', 'Alquiler', 'expense'),
('00000000-0000-0000-0000-000000000001', 'Otros Gastos', 'expense');

-- Crear cuentas bancarias básicas
INSERT INTO bank_accounts (organization_id, name, initial_balance, color) VALUES
('00000000-0000-0000-0000-000000000001', 'Cuenta Principal', 10000.00, '#3B82F6'),
('00000000-0000-0000-0000-000000000001', 'Cuenta Ahorros', 25000.00, '#10B981'),
('00000000-0000-0000-0000-000000000001', 'Línea Crédito', 0.00, '#F59E0B');

-- =====================================================
-- MENSAJE DE CONFIRMACIÓN
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE 'Tablas esenciales creadas exitosamente';
    RAISE NOTICE 'RLS deshabilitado temporalmente para permitir operaciones';
    RAISE NOTICE 'Datos básicos insertados';
END $$;
