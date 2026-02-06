ALTER TABLE public.cash_flow_accounts
ADD COLUMN IF NOT EXISTS category text;

-- (opcional)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cash_flow_accounts_category_chk'
  ) THEN
    ALTER TABLE public.cash_flow_accounts
    ADD CONSTRAINT cash_flow_accounts_category_chk
      CHECK (category IN ('ingresos','egresos'));
  END IF;
END $$;
