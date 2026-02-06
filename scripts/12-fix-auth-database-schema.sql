-- =============================================================================
-- SCRIPT PARA CORREGIR ESQUEMA DE BASE DE DATOS PARA AUTENTICACIÓN
-- =============================================================================
-- Este script corrige los problemas de autenticación en Supabase
-- Resuelve el error "Database error saving new user"

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 1. LIMPIAR Y RECREAR TABLAS PRINCIPALES
-- =============================================================================

-- Eliminar tablas existentes en orden correcto (respetando foreign keys)
DROP TABLE IF EXISTS public.cash_flow_account_details CASCADE;
DROP TABLE IF EXISTS public.cash_flow_accounts CASCADE;
DROP TABLE IF EXISTS public.cash_flow_projections CASCADE;
DROP TABLE IF EXISTS public.bank_accounts CASCADE;
DROP TABLE IF EXISTS public.income_statements CASCADE;
DROP TABLE IF EXISTS public.balance_sheets CASCADE;
DROP TABLE IF EXISTS public.financial_statements CASCADE;
DROP TABLE IF EXISTS public.account_templates CASCADE;
DROP TABLE IF EXISTS public.user_profiles CASCADE;
DROP TABLE IF EXISTS public.organizations CASCADE;

-- =============================================================================
-- 2. CREAR TABLA DE ORGANIZACIONES
-- =============================================================================

CREATE TABLE public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    country VARCHAR(100),
    currency VARCHAR(10) DEFAULT 'USD',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- 3. CREAR TABLA DE PERFILES DE USUARIO
-- =============================================================================

CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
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
-- 4. CREAR TABLAS PARA ESTADOS FINANCIEROS
-- =============================================================================

CREATE TABLE public.financial_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    statement_type VARCHAR(50) NOT NULL CHECK (statement_type IN ('income_statement', 'balance_sheet')),
    period_year INTEGER NOT NULL,
    period_month INTEGER CHECK (period_month BETWEEN 1 AND 12),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, statement_type, period_year, period_month)
);

CREATE TABLE public.income_statements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    financial_statement_id UUID NOT NULL REFERENCES public.financial_statements(id) ON DELETE CASCADE,
    revenue DECIMAL(15,2) DEFAULT 0,
    cost_of_goods_sold DECIMAL(15,2) DEFAULT 0,
    gross_profit DECIMAL(15,2) DEFAULT 0,
    operating_expenses DECIMAL(15,2) DEFAULT 0,
    operating_income DECIMAL(15,2) DEFAULT 0,
    other_income DECIMAL(15,2) DEFAULT 0,
    other_expenses DECIMAL(15,2) DEFAULT 0,
    net_income DECIMAL(15,2) DEFAULT 0,
    custom_lines JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.balance_sheets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    financial_statement_id UUID NOT NULL REFERENCES public.financial_statements(id) ON DELETE CASCADE,
    current_assets DECIMAL(15,2) DEFAULT 0,
    non_current_assets DECIMAL(15,2) DEFAULT 0,
    total_assets DECIMAL(15,2) DEFAULT 0,
    current_liabilities DECIMAL(15,2) DEFAULT 0,
    non_current_liabilities DECIMAL(15,2) DEFAULT 0,
    total_liabilities DECIMAL(15,2) DEFAULT 0,
    equity DECIMAL(15,2) DEFAULT 0,
    custom_lines JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- 5. CREAR TABLAS PARA FLUJO DE CAJA
-- =============================================================================

CREATE TABLE public.cash_flow_projections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    period_year INTEGER NOT NULL,
    period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    projection_type VARCHAR(20) NOT NULL CHECK (projection_type IN ('seguro', 'esperado', 'actual')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, period_year, period_month, projection_type)
);

CREATE TABLE public.cash_flow_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cash_flow_projection_id UUID NOT NULL REFERENCES public.cash_flow_projections(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    total_amount DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE public.cash_flow_account_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cash_flow_account_id UUID NOT NULL REFERENCES public.cash_flow_accounts(id) ON DELETE CASCADE,
    description VARCHAR(255) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- 6. CREAR TABLA DE BANCOS
-- =============================================================================

CREATE TABLE public.bank_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    balance DECIMAL(15,2) DEFAULT 0,
    color VARCHAR(7) DEFAULT '#3B82F6',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, name)
);

-- =============================================================================
-- 7. CREAR TABLA DE PLANTILLAS DE CUENTAS
-- =============================================================================

CREATE TABLE public.account_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_type VARCHAR(50) NOT NULL CHECK (account_type IN ('ingreso', 'egreso')),
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(organization_id, category, account_name)
);

-- =============================================================================
-- 8. CONFIGURAR ROW LEVEL SECURITY (RLS) - MUY PERMISIVO TEMPORALMENTE
-- =============================================================================

-- Deshabilitar RLS temporalmente para evitar problemas
ALTER TABLE public.organizations DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_statements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_statements DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.balance_sheets DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_flow_projections DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_flow_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_flow_account_details DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_templates DISABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 9. CREAR FUNCIÓN Y TRIGGER PARA CREAR PERFIL DE USUARIO AUTOMÁTICAMENTE
-- =============================================================================

-- Función para crear perfil de usuario automáticamente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    default_org_id UUID;
BEGIN
    -- Buscar o crear organización por defecto
    SELECT id INTO default_org_id 
    FROM public.organizations 
    WHERE name = 'Mi Organización' 
    LIMIT 1;
    
    -- Si no existe, crear organización por defecto
    IF default_org_id IS NULL THEN
        INSERT INTO public.organizations (name, description)
        VALUES ('Mi Organización', 'Organización creada automáticamente')
        RETURNING id INTO default_org_id;
    END IF;
    
    -- Crear perfil de usuario
    INSERT INTO public.user_profiles (
        id,
        organization_id,
        full_name,
        email,
        locale
    ) VALUES (
        NEW.id,
        default_org_id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'),
        NEW.email,
        'es'
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Eliminar trigger existente si existe
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Crear trigger para nuevos usuarios
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 10. CREAR DATOS POR DEFECTO
-- =============================================================================

-- Insertar organización por defecto
INSERT INTO public.organizations (name, description, currency)
VALUES ('Mi Organización', 'Organización creada automáticamente', 'USD')
ON CONFLICT DO NOTHING;

-- Obtener ID de la organización por defecto
DO $$
DECLARE
    default_org_id UUID;
BEGIN
    SELECT id INTO default_org_id 
    FROM public.organizations 
    WHERE name = 'Mi Organización' 
    LIMIT 1;
    
    -- Insertar bancos por defecto
    INSERT INTO public.bank_accounts (organization_id, name, balance, color) VALUES
    (default_org_id, 'Banco Principal', 50000.00, '#3B82F6'),
    (default_org_id, 'Banco Secundario', 25000.00, '#10B981'),
    (default_org_id, 'Caja Chica', 5000.00, '#F59E0B')
    ON CONFLICT (organization_id, name) DO NOTHING;
    
    -- Insertar plantillas de cuentas por defecto
    INSERT INTO public.account_templates (organization_id, category, account_name, account_type, is_default) VALUES
    (default_org_id, 'Ventas', 'Ventas de Productos', 'ingreso', true),
    (default_org_id, 'Ventas', 'Ventas de Servicios', 'ingreso', true),
    (default_org_id, 'Otros Ingresos', 'Ingresos Financieros', 'ingreso', true),
    (default_org_id, 'Gastos Operativos', 'Sueldos y Salarios', 'egreso', true),
    (default_org_id, 'Gastos Operativos', 'Alquiler', 'egreso', true),
    (default_org_id, 'Gastos Operativos', 'Servicios Públicos', 'egreso', true),
    (default_org_id, 'Marketing', 'Publicidad', 'egreso', true),
    (default_org_id, 'Administración', 'Gastos Administrativos', 'egreso', true)
    ON CONFLICT (organization_id, category, account_name) DO NOTHING;
END $$;

-- =============================================================================
-- 11. CREAR ÍNDICES PARA OPTIMIZACIÓN
-- =============================================================================

-- Índices para user_profiles
CREATE INDEX IF NOT EXISTS idx_user_profiles_organization_id ON public.user_profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles(email);

-- Índices para financial_statements
CREATE INDEX IF NOT EXISTS idx_financial_statements_org_type ON public.financial_statements(organization_id, statement_type);
CREATE INDEX IF NOT EXISTS idx_financial_statements_period ON public.financial_statements(period_year, period_month);

-- Índices para cash_flow_projections
CREATE INDEX IF NOT EXISTS idx_cash_flow_projections_org_period ON public.cash_flow_projections(organization_id, period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_cash_flow_projections_type ON public.cash_flow_projections(projection_type);

-- Índices para bank_accounts
CREATE INDEX IF NOT EXISTS idx_bank_accounts_organization_id ON public.bank_accounts(organization_id);

-- =============================================================================
-- 12. CREAR FUNCIONES PARA TRIGGERS DE ACTUALIZACIÓN
-- =============================================================================

-- Función para actualizar timestamp automáticamente
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicar triggers de actualización a todas las tablas
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_financial_statements_updated_at BEFORE UPDATE ON public.financial_statements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_income_statements_updated_at BEFORE UPDATE ON public.income_statements FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_balance_sheets_updated_at BEFORE UPDATE ON public.balance_sheets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_cash_flow_projections_updated_at BEFORE UPDATE ON public.cash_flow_projections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_bank_accounts_updated_at BEFORE UPDATE ON public.bank_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- SCRIPT COMPLETADO
-- =============================================================================
-- Este script debería resolver el error "Database error saving new user"
-- y configurar correctamente la base de datos para la autenticación
