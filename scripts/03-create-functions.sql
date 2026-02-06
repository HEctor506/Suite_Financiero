-- =============================================================================
-- FUNCIONES PERSONALIZADAS PARA INDUCOM ANALYTICS
-- =============================================================================
-- Este script crea funciones SQL personalizadas para cálculos financieros
-- y operaciones complejas que se ejecutan en la base de datos

-- =============================================================================
-- FUNCIÓN PARA CALCULAR RATIOS FINANCIEROS
-- =============================================================================

CREATE OR REPLACE FUNCTION calculate_financial_ratios(
    p_organization_id UUID,
    p_period_year INTEGER,
    p_period_month INTEGER DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    income_data RECORD;
    balance_data RECORD;
    ratios JSON;
BEGIN
    -- Obtener datos del estado de resultados
    SELECT 
        revenue, returns_allowances, other_income, cogs,
        selling_expenses, admin_general_expenses, r_and_d,
        depreciation_amortization, other_operating_expenses,
        interest_expense, other_non_operating, taxes,
        operating_income, ebt, net_income, capex
    INTO income_data
    FROM financial_statements fs
    JOIN income_statements is_table ON fs.id = is_table.financial_statement_id
    WHERE fs.organization_id = p_organization_id
    AND fs.period_year = p_period_year
    AND (p_period_month IS NULL OR fs.period_month = p_period_month)
    AND fs.statement_type = 'income_statement'
    ORDER BY fs.updated_at DESC
    LIMIT 1;

    -- Obtener datos del balance general
    SELECT 
        cash, accounts_receivable, inventory, other_current_assets, total_current_assets,
        ppe_net, intangible_assets, other_non_current_assets, total_assets,
        accounts_payable, short_term_debt, other_current_liabilities, total_current_liabilities,
        long_term_debt, other_non_current_liabilities, total_liabilities,
        common_equity, retained_earnings, other_equity, total_equity
    INTO balance_data
    FROM financial_statements fs
    JOIN balance_sheets bs ON fs.id = bs.financial_statement_id
    WHERE fs.organization_id = p_organization_id
    AND fs.period_year = p_period_year
    AND (p_period_month IS NULL OR fs.period_month = p_period_month)
    AND fs.statement_type = 'balance_sheet'
    ORDER BY fs.updated_at DESC
    LIMIT 1;

    -- Calcular ratios financieros
    SELECT json_build_object(
        'liquidity_ratios', json_build_object(
            'current_ratio', CASE 
                WHEN balance_data.total_current_liabilities > 0 
                THEN balance_data.total_current_assets / balance_data.total_current_liabilities 
                ELSE NULL 
            END,
            'quick_ratio', CASE 
                WHEN balance_data.total_current_liabilities > 0 
                THEN (balance_data.total_current_assets - balance_data.inventory) / balance_data.total_current_liabilities 
                ELSE NULL 
            END,
            'cash_ratio', CASE 
                WHEN balance_data.total_current_liabilities > 0 
                THEN balance_data.cash / balance_data.total_current_liabilities 
                ELSE NULL 
            END
        ),
        'leverage_ratios', json_build_object(
            'debt_ratio', CASE 
                WHEN balance_data.total_assets > 0 
                THEN balance_data.total_liabilities / balance_data.total_assets 
                ELSE NULL 
            END,
            'debt_to_equity', CASE 
                WHEN balance_data.total_equity > 0 
                THEN balance_data.total_liabilities / balance_data.total_equity 
                ELSE NULL 
            END,
            'equity_multiplier', CASE 
                WHEN balance_data.total_equity > 0 
                THEN balance_data.total_assets / balance_data.total_equity 
                ELSE NULL 
            END
        ),
        'profitability_ratios', json_build_object(
            'gross_margin', CASE 
                WHEN (income_data.revenue - income_data.returns_allowances + income_data.other_income) > 0 
                THEN (income_data.revenue - income_data.returns_allowances + income_data.other_income - income_data.cogs) / (income_data.revenue - income_data.returns_allowances + income_data.other_income)
                ELSE NULL 
            END,
            'operating_margin', CASE 
                WHEN (income_data.revenue - income_data.returns_allowances + income_data.other_income) > 0 
                THEN income_data.operating_income / (income_data.revenue - income_data.returns_allowances + income_data.other_income)
                ELSE NULL 
            END,
            'net_margin', CASE 
                WHEN (income_data.revenue - income_data.returns_allowances + income_data.other_income) > 0 
                THEN income_data.net_income / (income_data.revenue - income_data.returns_allowances + income_data.other_income)
                ELSE NULL 
            END,
            'roa', CASE 
                WHEN balance_data.total_assets > 0 
                THEN income_data.net_income / balance_data.total_assets 
                ELSE NULL 
            END,
            'roe', CASE 
                WHEN balance_data.total_equity > 0 
                THEN income_data.net_income / balance_data.total_equity 
                ELSE NULL 
            END
        )
    ) INTO ratios;

    RETURN ratios;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- FUNCIÓN PARA OBTENER RESUMEN DE FLUJO DE CAJA
-- =============================================================================

CREATE OR REPLACE FUNCTION get_cash_flow_summary(
    p_organization_id UUID,
    p_period_year INTEGER,
    p_period_month INTEGER
)
RETURNS JSON AS $$
DECLARE
    summary JSON;
BEGIN
    SELECT json_build_object(
        'seguro', (
            SELECT json_object_agg(
                category,
                json_build_object(
                    'total', COALESCE(SUM(total_amount), 0),
                    'accounts', COUNT(*)
                )
            )
            FROM cash_flow_projections cfp
            JOIN cash_flow_accounts cfa ON cfp.id = cfa.cash_flow_projection_id
            WHERE cfp.organization_id = p_organization_id
            AND cfp.period_year = p_period_year
            AND cfp.period_month = p_period_month
            AND cfp.projection_type = 'seguro'
            GROUP BY category
        ),
        'esperado', (
            SELECT json_object_agg(
                category,
                json_build_object(
                    'total', COALESCE(SUM(total_amount), 0),
                    'accounts', COUNT(*)
                )
            )
            FROM cash_flow_projections cfp
            JOIN cash_flow_accounts cfa ON cfp.id = cfa.cash_flow_projection_id
            WHERE cfp.organization_id = p_organization_id
            AND cfp.period_year = p_period_year
            AND cfp.period_month = p_period_month
            AND cfp.projection_type = 'esperado'
            GROUP BY category
        ),
        'actual', (
            SELECT json_object_agg(
                category,
                json_build_object(
                    'total', COALESCE(SUM(total_amount), 0),
                    'accounts', COUNT(*)
                )
            )
            FROM cash_flow_projections cfp
            JOIN cash_flow_accounts cfa ON cfp.id = cfa.cash_flow_projection_id
            WHERE cfp.organization_id = p_organization_id
            AND cfp.period_year = p_period_year
            AND cfp.period_month = p_period_month
            AND cfp.projection_type = 'actual'
            GROUP BY category
        )
    ) INTO summary;

    RETURN summary;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- FUNCIÓN PARA LIMPIAR DATOS ANTIGUOS
-- =============================================================================

CREATE OR REPLACE FUNCTION cleanup_old_data(months_to_keep INTEGER DEFAULT 24)
RETURNS INTEGER AS $$
DECLARE
    cutoff_date DATE;
    deleted_count INTEGER := 0;
BEGIN
    cutoff_date := CURRENT_DATE - INTERVAL '1 month' * months_to_keep;
    
    -- Eliminar proyecciones de flujo de caja antiguas
    DELETE FROM cash_flow_projections 
    WHERE created_at < cutoff_date;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
