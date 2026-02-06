-- =============================================================================
-- VERIFICACIÓN Y CORRECCIÓN DEL ESQUEMA DE CASH FLOW
-- =============================================================================
-- Este script verifica que todas las tablas y columnas necesarias existan

-- Verificar si la tabla cash_flow_accounts existe y tiene todas las columnas
DO $$
BEGIN
    -- Verificar si la tabla existe
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'cash_flow_accounts') THEN
        RAISE NOTICE 'Tabla cash_flow_accounts no existe, creándola...';
        
        CREATE TABLE cash_flow_accounts (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            cash_flow_projection_id UUID REFERENCES cash_flow_projections(id) ON DELETE CASCADE,
            category VARCHAR(50) NOT NULL CHECK (category IN ('ingresos', 'egresos')),
            account_name VARCHAR(255) NOT NULL,
            total_amount NUMERIC(15,2) DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );
        
        -- Crear índices
        CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_projection_id ON cash_flow_accounts(cash_flow_projection_id);
        CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category ON cash_flow_accounts(category);
        
        RAISE NOTICE 'Tabla cash_flow_accounts creada exitosamente';
    ELSE
        RAISE NOTICE 'Tabla cash_flow_accounts ya existe';
        
        -- Verificar si la columna category existe
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'category'
        ) THEN
            RAISE NOTICE 'Columna category no existe, agregándola...';
            ALTER TABLE cash_flow_accounts ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos' CHECK (category IN ('ingresos', 'egresos'));
            CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category ON cash_flow_accounts(category);
            RAISE NOTICE 'Columna category agregada exitosamente';
        ELSE
            RAISE NOTICE 'Columna category ya existe';
        END IF;
        
        -- Verificar si la columna account_name existe
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'account_name'
        ) THEN
            RAISE NOTICE 'Columna account_name no existe, agregándola...';
            ALTER TABLE cash_flow_accounts ADD COLUMN account_name VARCHAR(255) NOT NULL DEFAULT '';
            RAISE NOTICE 'Columna account_name agregada exitosamente';
        ELSE
            RAISE NOTICE 'Columna account_name ya existe';
        END IF;
        
        -- Verificar si la columna total_amount existe
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'total_amount'
        ) THEN
            RAISE NOTICE 'Columna total_amount no existe, agregándola...';
            ALTER TABLE cash_flow_accounts ADD COLUMN total_amount NUMERIC(15,2) DEFAULT 0;
            RAISE NOTICE 'Columna total_amount agregada exitosamente';
        ELSE
            RAISE NOTICE 'Columna total_amount ya existe';
        END IF;
    END IF;
    
    -- Verificar RLS
    IF NOT EXISTS (
        SELECT FROM pg_policies 
        WHERE tablename = 'cash_flow_accounts'
    ) THEN
        RAISE NOTICE 'Configurando RLS para cash_flow_accounts...';
        
        ALTER TABLE cash_flow_accounts ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Users can view cash flow accounts from their organization" ON cash_flow_accounts
            FOR SELECT USING (
                cash_flow_projection_id IN (
                    SELECT id FROM cash_flow_projections 
                    WHERE organization_id IN (
                        SELECT organization_id FROM user_profiles 
                        WHERE id = auth.uid()
                    )
                )
            );
            
        CREATE POLICY "Users can insert cash flow accounts for their organization" ON cash_flow_accounts
            FOR INSERT WITH CHECK (
                cash_flow_projection_id IN (
                    SELECT id FROM cash_flow_projections 
                    WHERE organization_id IN (
                        SELECT organization_id FROM user_profiles 
                        WHERE id = auth.uid()
                    )
                )
            );
            
        CREATE POLICY "Users can update cash flow accounts from their organization" ON cash_flow_accounts
            FOR UPDATE USING (
                cash_flow_projection_id IN (
                    SELECT id FROM cash_flow_projections 
                    WHERE organization_id IN (
                        SELECT organization_id FROM user_profiles 
                        WHERE id = auth.uid()
                    )
                )
            );
            
        CREATE POLICY "Users can delete cash flow accounts from their organization" ON cash_flow_accounts
            FOR DELETE USING (
                cash_flow_projection_id IN (
                    SELECT id FROM cash_flow_projections 
                    WHERE organization_id IN (
                        SELECT organization_id FROM user_profiles 
                        WHERE id = auth.uid()
                    )
                )
            );
            
        RAISE NOTICE 'RLS configurado exitosamente para cash_flow_accounts';
    ELSE
        RAISE NOTICE 'RLS ya está configurado para cash_flow_accounts';
    END IF;
    
    RAISE NOTICE 'Verificación del esquema completada exitosamente';
END $$;
