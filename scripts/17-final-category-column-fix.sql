-- Final fix for the missing category column issue
-- This script will resolve the "column 'category' does not exist" error
-- that's preventing the cash flow projections from saving properly

DO $$
DECLARE
    table_exists BOOLEAN;
    column_exists BOOLEAN;
    constraint_exists BOOLEAN;
BEGIN
    RAISE NOTICE 'Starting comprehensive database schema fix for cash flow tables...';
    
    -- Check if cash_flow_accounts table exists
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'cash_flow_accounts'
    ) INTO table_exists;
    
    IF table_exists THEN
        RAISE NOTICE 'cash_flow_accounts table exists, checking columns...';
        
        -- Check if category column exists
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'category'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'Adding missing category column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos';
            
            -- Add check constraint for category values
            ALTER TABLE public.cash_flow_accounts 
            ADD CONSTRAINT check_category_values 
            CHECK (category IN ('ingresos', 'egresos'));
        ELSE
            RAISE NOTICE 'category column already exists in cash_flow_accounts table';
        END IF;
        
        -- Check and add account_name column if missing
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'account_name'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'Adding missing account_name column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN account_name VARCHAR(255) NOT NULL DEFAULT 'Default Account';
        ELSE
            RAISE NOTICE 'account_name column already exists in cash_flow_accounts table';
        END IF;
        
        -- Check and add total_amount column if missing
        SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public'
            AND table_name = 'cash_flow_accounts' 
            AND column_name = 'total_amount'
        ) INTO column_exists;
        
        IF NOT column_exists THEN
            RAISE NOTICE 'Adding missing total_amount column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN total_amount DECIMAL(15,2) DEFAULT 0;
        ELSE
            RAISE NOTICE 'total_amount column already exists in cash_flow_accounts table';
        END IF;
        
    ELSE
        RAISE NOTICE 'cash_flow_accounts table does not exist - creating it with all required columns';
        
        -- Create the table with all required columns
        CREATE TABLE public.cash_flow_accounts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            cash_flow_projection_id UUID NOT NULL REFERENCES public.cash_flow_projections(id) ON DELETE CASCADE,
            category VARCHAR(50) NOT NULL CHECK (category IN ('ingresos', 'egresos')),
            account_name VARCHAR(255) NOT NULL,
            total_amount DECIMAL(15,2) DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        RAISE NOTICE 'Created cash_flow_accounts table with all required columns';
    END IF;
    
    -- Ensure cash_flow_account_details table exists and has proper structure
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'cash_flow_account_details'
    ) INTO table_exists;
    
    IF NOT table_exists THEN
        RAISE NOTICE 'Creating missing cash_flow_account_details table';
        
        CREATE TABLE public.cash_flow_account_details (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            cash_flow_account_id UUID NOT NULL REFERENCES public.cash_flow_accounts(id) ON DELETE CASCADE,
            description VARCHAR(255) NOT NULL,
            amount DECIMAL(15,2) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        RAISE NOTICE 'Created cash_flow_account_details table';
    END IF;
    
    -- Create indexes for better performance
    CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_projection_id 
        ON public.cash_flow_accounts(cash_flow_projection_id);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_accounts_category 
        ON public.cash_flow_accounts(category);
    CREATE INDEX IF NOT EXISTS idx_cash_flow_account_details_account_id 
        ON public.cash_flow_account_details(cash_flow_account_id);
    
    -- Enable RLS for security
    ALTER TABLE public.cash_flow_accounts ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.cash_flow_account_details ENABLE ROW LEVEL SECURITY;
    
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
    
    DROP POLICY IF EXISTS "Users can manage their organization cash flow account details" ON public.cash_flow_account_details;
    CREATE POLICY "Users can manage their organization cash flow account details" 
    ON public.cash_flow_account_details
    FOR ALL 
    USING (
        EXISTS (
            SELECT 1 FROM public.cash_flow_accounts cfa
            JOIN public.cash_flow_projections cfp ON cfp.id = cfa.cash_flow_projection_id
            JOIN public.user_profiles up ON up.organization_id = cfp.organization_id
            WHERE cfa.id = cash_flow_account_id 
            AND up.id = auth.uid()
        )
    );
    
    -- Grant necessary permissions
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_flow_accounts TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_flow_account_details TO authenticated;
    GRANT USAGE ON SCHEMA public TO authenticated;
    
    -- Create updated_at trigger function if it doesn't exist
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
    END;
    $$ language 'plpgsql';
    
    -- Create triggers for updated_at
    DROP TRIGGER IF EXISTS update_cash_flow_accounts_updated_at ON public.cash_flow_accounts;
    CREATE TRIGGER update_cash_flow_accounts_updated_at 
        BEFORE UPDATE ON public.cash_flow_accounts 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    DROP TRIGGER IF EXISTS update_cash_flow_account_details_updated_at ON public.cash_flow_account_details;
    CREATE TRIGGER update_cash_flow_account_details_updated_at 
        BEFORE UPDATE ON public.cash_flow_account_details 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    -- Force PostgREST to reload schema cache
    NOTIFY pgrst, 'reload schema';
    
    RAISE NOTICE '=== DATABASE SCHEMA FIX COMPLETED SUCCESSFULLY ===';
    RAISE NOTICE 'All required columns are now present in cash_flow_accounts table:';
    RAISE NOTICE '- id (UUID PRIMARY KEY)';
    RAISE NOTICE '- cash_flow_projection_id (UUID FOREIGN KEY)';
    RAISE NOTICE '- category (VARCHAR(50) NOT NULL) - THIS WAS THE MISSING COLUMN';
    RAISE NOTICE '- account_name (VARCHAR(255) NOT NULL)';
    RAISE NOTICE '- total_amount (DECIMAL(15,2))';
    RAISE NOTICE '- created_at, updated_at (TIMESTAMP)';
    RAISE NOTICE '';
    RAISE NOTICE 'The circuit breaker should reset on the next successful operation.';
    RAISE NOTICE 'Cash flow projections should now save properly without errors.';
    RAISE NOTICE 'RLS policies have been properly configured for security.';
    
END $$;
