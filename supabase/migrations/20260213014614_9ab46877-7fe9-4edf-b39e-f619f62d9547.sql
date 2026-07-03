
-- Add columns to financial_transactions
ALTER TABLE public.financial_transactions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pago',
  ADD COLUMN IF NOT EXISTS due_date date,
  ADD COLUMN IF NOT EXISTS payment_date date,
  ADD COLUMN IF NOT EXISTS notes text;

-- Create financial_goals table
CREATE TABLE public.financial_goals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  period_type text NOT NULL DEFAULT 'mensal',
  period_start date NOT NULL,
  period_end date NOT NULL,
  target_amount numeric NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;

-- RLS policies for financial_goals (same as financial_transactions)
CREATE POLICY "Gestao can manage goals"
  ON public.financial_goals
  FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND has_role(auth.uid(), 'gestao'::app_role)
  );

CREATE POLICY "Gestao can view goals"
  ON public.financial_goals
  FOR SELECT
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND has_role(auth.uid(), 'gestao'::app_role)
  );

-- Trigger for updated_at
CREATE TRIGGER update_financial_goals_updated_at
  BEFORE UPDATE ON public.financial_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
