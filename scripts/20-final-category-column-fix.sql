-- =============================================================================
-- FINAL FIX FOR CATEGORY COLUMN ISSUE
-- =============================================================================
-- This script will definitively fix the missing category column issue
-- that is causing the circuit breaker to open

DO $$
BEGIN
    RAISE NOTICE 'Starting final category column fix...';
    
    -- First, check if the table exists
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'cash_flow_accounts') THEN
        RAISE NOTICE 'Creating cash_flow_accounts table with proper schema...';
        
        CREATE TABLE cash_flow_accounts (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            cash_flow_projection_id UUID REFERENCES cash_flow_projections(id) ON DELETE CASCADE,
            category VARCHAR(50) NOT NULL CHECK (category IN ('ingresos', 'egresos')),
            account_name VARCHAR(255) NOT NULL,
            total_amount NUMERIC(15,2) DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        
        -- Create indexes
        CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_projection_id ON cash_flow_accounts(cash_flow_projection_id);
        CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category ON cash_flow_accounts(category);
        
        RAISE NOTICE 'Table cash_flow_accounts created successfully with category column';
        
    ELSE
        RAISE NOTICE 'Table cash_flow_accounts exists, checking for category column...';
        
        -- Check if category column exists
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'category'
        ) THEN
            RAISE NOTICE 'Adding missing category column...';
            
            -- Add the category column with proper constraints
            ALTER TABLE cash_flow_accounts 
            ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos' 
            CHECK (category IN ('ingresos', 'egresos'));
            
            -- Create index for the new column
            CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category ON cash_flow_accounts(category);
            
            RAISE NOTICE 'Category column added successfully!';
        ELSE
            RAISE NOTICE 'Category column already exists';
        END IF;
        
        -- Ensure account_name column exists
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'account_name'
        ) THEN
            RAISE NOTICE 'Adding missing account_name column...';
            ALTER TABLE cash_flow_accounts ADD COLUMN account_name VARCHAR(255) NOT NULL DEFAULT '';
            RAISE NOTICE 'Account_name column added successfully!';
        END IF;
        
        -- Ensure total_amount column exists
        IF NOT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_name = 'cash_flow_accounts' 
            AND column_name = 'total_amount'
        ) THEN
            RAISE NOTICE 'Adding missing total_amount column...';
            ALTER TABLE cash_flow_accounts ADD COLUMN total_amount NUMERIC(15,2) DEFAULT 0;
            RAISE NOTICE 'Total_amount column added successfully!';
        END IF;
    END IF;
    
    -- Enable RLS if not already enabled
    ALTER TABLE cash_flow_accounts ENABLE ROW LEVEL SECURITY;
    
    -- Drop existing policies to avoid conflicts
    DROP POLICY IF EXISTS "Users can view cash flow accounts from their organization" ON cash_flow_accounts;
    DROP POLICY IF EXISTS "Users can insert cash flow accounts for their organization" ON cash_flow_accounts;
    DROP POLICY IF EXISTS "Users can update cash flow accounts from their organization" ON cash_flow_accounts;
    DROP POLICY IF EXISTS "Users can delete cash flow accounts from their organization" ON cash_flow_accounts;
    
    -- Create RLS policies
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
    
    -- Grant permissions
    GRANT SELECT, INSERT, UPDATE, DELETE ON cash_flow_accounts TO authenticated;
    
    RAISE NOTICE 'Final category column fix completed successfully!';
    RAISE NOTICE 'The circuit breaker should now work properly with the fixed database schema.';
    
END $$;
