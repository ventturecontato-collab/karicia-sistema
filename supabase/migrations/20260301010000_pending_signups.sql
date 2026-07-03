-- Tabela para guardar dados de cadastro até pagamento ser confirmado
CREATE TABLE IF NOT EXISTS public.pending_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  clinic_name text NOT NULL,
  phone text,
  cnpj text,
  plan_slug text NOT NULL,
  asaas_customer_id text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '72 hours')
);

CREATE INDEX IF NOT EXISTS idx_pending_signups_email ON public.pending_signups(email);
CREATE INDEX IF NOT EXISTS idx_pending_signups_asaas_customer ON public.pending_signups(asaas_customer_id);
CREATE INDEX IF NOT EXISTS idx_pending_signups_status ON public.pending_signups(status);

ALTER TABLE public.pending_signups ENABLE ROW LEVEL SECURITY;
-- Sem policies = acesso negado para anon/authenticated. Apenas service_role acessa.
