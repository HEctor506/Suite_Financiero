-- Execute the comprehensive fix for missing category column
-- This will resolve the circuit breaker issue by fixing the underlying database schema problem

DO $$
DECLARE
    table_exists BOOLEAN;
    column_exists BOOLEAN;
BEGIN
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
            RAISE NOTICE 'Adding missing category column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos';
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
            category VARCHAR(50) NOT NULL,
            account_name VARCHAR(255) NOT NULL,
            total_amount DECIMAL(15,2) DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        RAISE NOTICE 'Created cash_flow_accounts table with all required columns';
    END IF;
    
    -- Ensure cash_flow_account_details table exists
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
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        RAISE NOTICE 'Created cash_flow_account_details table';
    END IF;
    
    -- Enable RLS for security
    ALTER TABLE public.cash_flow_accounts ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.cash_flow_account_details ENABLE ROW LEVEL SECURITY;
    
    -- Create RLS policies if they don't exist
    DO $policy$
    BEGIN
        -- Policy for cash_flow_accounts
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE tablename = 'cash_flow_accounts' 
            AND policyname = 'Users can manage their organization cash flow accounts'
        ) THEN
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
        END IF;
        
        -- Policy for cash_flow_account_details
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies 
            WHERE tablename = 'cash_flow_account_details' 
            AND policyname = 'Users can manage their organization cash flow account details'
        ) THEN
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
        END IF;
    END $policy$;
    
    -- Force PostgREST to reload schema cache
    NOTIFY pgrst, 'reload schema';
    
    RAISE NOTICE 'Database schema fix completed successfully';
    RAISE NOTICE 'All required columns are now present in cash_flow_accounts table';
    RAISE NOTICE 'Circuit breaker should reset on next successful operation';
    RAISE NOTICE 'RLS policies have been properly configured for security';
    
END $$;
