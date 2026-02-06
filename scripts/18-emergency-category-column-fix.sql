-- Emergency fix for the missing category column issue
-- This script will resolve the "column 'category' does not exist" error
-- that's preventing the cash flow projections from saving properly

DO $$
DECLARE
    table_exists BOOLEAN;
    column_exists BOOLEAN;
BEGIN
    RAISE NOTICE 'Starting emergency database schema fix for cash flow tables...';
    
    -- Check if cash_flow_accounts table exists
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'cash_flow_accounts'
    ) INTO table_exists;
    
    IF table_exists THEN
        RAISE NOTICE 'cash_flow_accounts table exists, checking for category column...';
        
        -- Check if category column exists
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'category'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'ADDING MISSING CATEGORY COLUMN - This will fix the database error';
            
            -- Add the missing category column
            ALTER TABLE public.cash_flow_accounts 
            ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos';
            
            -- Add check constraint for category values
            ALTER TABLE public.cash_flow_accounts 
            ADD CONSTRAINT check_category_values 
            CHECK (category IN ('ingresos', 'egresos'));
            
            RAISE NOTICE 'SUCCESS: Added category column to cash_flow_accounts table';
        ELSE
            RAISE NOTICE 'Category column already exists in cash_flow_accounts table';
        END IF;
        
        -- Ensure account_name column exists
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'account_name'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'Adding missing account_name column';
            ALTER TABLE public.cash_flow_accounts 
            ADD COLUMN account_name VARCHAR(255) NOT NULL DEFAULT 'Default Account';
        END IF;
        
        -- Ensure total_amount column exists
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'total_amount'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'Adding missing total_amount column';
            ALTER TABLE public.cash_flow_accounts 
            ADD COLUMN total_amount DECIMAL(15,2) DEFAULT 0;
        END IF;
        
    ELSE
        RAISE NOTICE 'cash_flow_accounts table does not exist - creating it with all required columns';
        
        -- Create the table with all required columns including category
        CREATE TABLE public.cash_flow_accounts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            cash_flow_projection_id UUID NOT NULL REFERENCES public.cash_flow_projections(id) ON DELETE CASCADE,
            category VARCHAR(50) NOT NULL CHECK (category IN ('ingresos', 'egresos')),
            account_name VARCHAR(255) NOT NULL,
            total_amount DECIMAL(15,2) DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        RAISE NOTICE 'Created cash_flow_accounts table with category column';
    END IF;
    
    -- Create indexes for better performance
    CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_projection_id 
        ON public.cash_flow_accounts(cash_flow_projection_id);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category 
        ON public.cash_flow_accounts(category);
    
    -- Enable RLS for security
    ALTER TABLE public.cash_flow_accounts ENABLE ROW LEVEL SECURITY;
    
    -- Create or update RLS policies
    DROP POLICY IF EXISTS "Users can manage their organization cash flow accounts" ON public.cash_flow_accounts;
    CREATE POLICY "Users can manage their organization cash flow accounts" 
    ON public.cash_flow_accounts
    FOR ALL 
    USING (
        EXISTS (
            SELECT 1 FROM public.cash_flow_projections cfp
            JOIN public.user_profiles up ON up.organization_id = cfp.organization_id
            WHERE cfp.id = cash_flow_projection_id 
            AND up.id = auth.uid()
        )
    );
    
    -- Grant necessary permissions
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_flow_accounts TO authenticated;
    GRANT USAGE ON SCHEMA public TO authenticated;
    
    -- Create updated_at trigger function if it doesn't exist
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
    END;
    $$ language 'plpgsql';
    
    -- Create trigger for updated_at
    DROP TRIGGER IF EXISTS update_cash_flow_accounts_updated_at ON public.cash_flow_accounts;
    CREATE TRIGGER update_cash_flow_accounts_updated_at 
        BEFORE UPDATE ON public.cash_flow_accounts 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    -- Force PostgREST to reload schema cache
    NOTIFY pgrst, 'reload schema';
    
    RAISE NOTICE '=== EMERGENCY DATABASE FIX COMPLETED ===';
    RAISE NOTICE 'The missing category column has been added to cash_flow_accounts table';
    RAISE NOTICE 'This should resolve the "column category does not exist" error';
    RAISE NOTICE 'The circuit breaker will reset on the next successful operation';
    RAISE NOTICE 'Cash flow projections should now save properly';
    
END $$;
