-- =============================================================================
-- DATOS INICIALES PARA INDUCOM ANALYTICS
-- =============================================================================
-- Este script inserta datos de prueba para facilitar el desarrollo y testing
-- Incluye organizaciones, plantillas de cuentas y datos de ejemplo

-- =============================================================================
-- ORGANIZACIÓN DE EJEMPLO
-- =============================================================================

-- Insertar organización de ejemplo
INSERT INTO organizations (id, name, description, industry, country, currency)
VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    'Inducom Analytics Demo',
    'Organización de demostración para Inducom Analytics',
    'Technology',
    'Ecuador',
    'USD'
) ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- PLANTILLAS DE CUENTAS PREDETERMINADAS
-- =============================================================================

-- Plantillas de cuentas de ingresos
INSERT INTO account_templates (organization_id, category, account_name, is_default) VALUES
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Ventas contado', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Cobros a crédito', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Servicios técnicos', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Contratos postventa', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Devoluciones proveedores', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Ingresos financieros (intereses)', true),
('550e8400-e29b-41d4-a716-446655440000', 'ingresos', 'Otros ingresos', true)
ON CONFLICT DO NOTHING;

-- Plantillas de cuentas de egresos
INSERT INTO account_templates (organization_id, category, account_name, is_default) VALUES
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Compras de inventario', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Nómina y beneficios', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Comisiones de venta', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Alquileres y mantenimiento', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Servicios básicos (agua, luz, internet)', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Logística (fletes, aduana)', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Marketing y publicidad', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Impuestos y tasas', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Seguros', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Honorarios profesionales', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Intereses y comisiones bancarias', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Capex', true),
('550e8400-e29b-41d4-a716-446655440000', 'egresos', 'Otros egresos', true)
ON CONFLICT DO NOTHING;

-- =============================================================================
-- BANCOS DE EJEMPLO
-- =============================================================================

-- Insertar bancos de ejemplo
INSERT INTO banks (organization_id, name, balance, color) VALUES
('550e8400-e29b-41d4-a716-446655440000', 'Banco Pichincha', 50000.00, '#00005b'),
('550e8400-e29b-41d4-a716-446655440000', 'Banco Guayaquil', 25000.00, '#1e1b4b'),
('550e8400-e29b-41d4-a716-446655440000', 'Banco del Pacífico', 15000.00, '#312e81')
ON CONFLICT DO NOTHING;

-- =============================================================================
-- DATOS FINANCIEROS DE EJEMPLO
-- =============================================================================

-- Crear estado financiero de ejemplo para el año actual
INSERT INTO financial_statements (
    id,
    organization_id,
    period_year,
    period_month,
    statement_type
) VALUES (
    '660e8400-e29b-41d4-a716-446655440001',
    '550e8400-e29b-41d4-a716-446655440000',
    EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER,
    NULL,
    'income_statement'
), (
    '660e8400-e29b-41d4-a716-446655440002',
    '550e8400-e29b-41d4-a716-446655440000',
    EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER,
    NULL,
    'balance_sheet'
) ON CONFLICT DO NOTHING;

-- Estado de resultados de ejemplo
INSERT INTO income_statements (
    financial_statement_id,
    revenue,
    returns_allowances,
    other_income,
    cogs,
    selling_expenses,
    admin_general_expenses,
    r_and_d,
    depreciation_amortization,
    other_operating_expenses,
    interest_expense,
    other_non_operating,
    taxes,
    operating_income,
    ebt,
    net_income,
    capex
) VALUES (
    '660e8400-e29b-41d4-a716-446655440001',
    1000000.00,  -- revenue
    50000.00,    -- returns_allowances
    25000.00,    -- other_income
    600000.00,   -- cogs
    80000.00,    -- selling_expenses
    120000.00,   -- admin_general_expenses
    30000.00,    -- r_and_d
    40000.00,    -- depreciation_amortization
    20000.00,    -- other_operating_expenses
    15000.00,    -- interest_expense
    5000.00,     -- other_non_operating
    25000.00,    -- taxes
    85000.00,    -- operating_income (calculated)
    65000.00,    -- ebt (calculated)
    40000.00,    -- net_income (calculated)
    50000.00     -- capex
) ON CONFLICT DO NOTHING;

-- Balance general de ejemplo
INSERT INTO balance_sheets (
    financial_statement_id,
    cash,
    accounts_receivable,
    inventory,
    other_current_assets,
    total_current_assets,
    ppe_net,
    intangible_assets,
    other_non_current_assets,
    total_assets,
    accounts_payable,
    short_term_debt,
    other_current_liabilities,
    total_current_liabilities,
    long_term_debt,
    other_non_current_liabilities,
    total_liabilities,
    common_equity,
    retained_earnings,
    other_equity,
    total_equity
) VALUES (
    '660e8400-e29b-41d4-a716-446655440002',
    100000.00,   -- cash
    150000.00,   -- accounts_receivable
    200000.00,   -- inventory
    50000.00,    -- other_current_assets
    500000.00,   -- total_current_assets
    800000.00,   -- ppe_net
    100000.00,   -- intangible_assets
    100000.00,   -- other_non_current_assets
    1500000.00,  -- total_assets
    80000.00,    -- accounts_payable
    50000.00,    -- short_term_debt
    70000.00,    -- other_current_liabilities
    200000.00,   -- total_current_liabilities
    400000.00,   -- long_term_debt
    100000.00,   -- other_non_current_liabilities
    700000.00,   -- total_liabilities
    600000.00,   -- common_equity
    150000.00,   -- retained_earnings
    50000.00,    -- other_equity
    800000.00    -- total_equity
) ON CONFLICT DO NOTHING;
