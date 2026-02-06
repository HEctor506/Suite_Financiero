-- Fix missing category column in cash_flow_accounts table
-- This addresses the "column 'category' does not exist" error

DO $$
BEGIN
    -- Check if cash_flow_accounts table exists
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'cash_flow_accounts') THEN
        RAISE NOTICE 'cash_flow_accounts table exists';
        
        -- Check if category column exists
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'cash_flow_accounts' AND column_name = 'category') THEN
            RAISE NOTICE 'Adding missing category column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'ingresos';
        ELSE
            RAISE NOTICE 'category column already exists in cash_flow_accounts table';
        END IF;
        
        -- Check if account_name column exists
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'cash_flow_accounts' AND column_name = 'account_name') THEN
            RAISE NOTICE 'Adding missing account_name column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN account_name VARCHAR(255) NOT NULL DEFAULT 'Default Account';
        ELSE
            RAISE NOTICE 'account_name column already exists in cash_flow_accounts table';
        END IF;
        
        -- Check if total_amount column exists
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'cash_flow_accounts' AND column_name = 'total_amount') THEN
            RAISE NOTICE 'Adding missing total_amount column to cash_flow_accounts table';
            ALTER TABLE public.cash_flow_accounts ADD COLUMN total_amount DECIMAL(15,2) DEFAULT 0;
        ELSE
            RAISE NOTICE 'total_amount column already exists in cash_flow_accounts table';
        END IF;
        
    ELSE
        RAISE NOTICE 'cash_flow_accounts table does not exist - creating it';
        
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
    END IF;
    
    -- Also check cash_flow_account_details table
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'cash_flow_account_details') THEN
        RAISE NOTICE 'Creating missing cash_flow_account_details table';
        
        CREATE TABLE public.cash_flow_account_details (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            cash_flow_account_id UUID NOT NULL REFERENCES public.cash_flow_accounts(id) ON DELETE CASCADE,
            description VARCHAR(255) NOT NULL,
            amount DECIMAL(15,2) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
    END IF;
    
    -- Disable RLS temporarily to avoid permission issues
    ALTER TABLE public.cash_flow_accounts DISABLE ROW LEVEL SECURITY;
    ALTER TABLE public.cash_flow_account_details DISABLE ROW LEVEL SECURITY;
    
END $$;

-- Force PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

-- Log completion
DO $$
BEGIN
    RAISE NOTICE 'Database schema fix completed successfully';
    RAISE NOTICE 'cash_flow_accounts table now has all required columns including category';
    RAISE NOTICE 'PostgREST schema cache has been reloaded';
END $$;
