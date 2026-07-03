-- =============================================================================
-- MIGRATION: Subscription & Billing Tables
-- Tables for managing subscription plans, clinic subscriptions, and payments.
-- Integrates with Asaas payment gateway.
-- =============================================================================

-- Subscription plans available for purchase
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  price_monthly integer NOT NULL,  -- in centavos (R$99.00 = 9900)
  features jsonb NOT NULL DEFAULT '{}',
  max_patients integer,            -- NULL = unlimited
  max_users integer,               -- NULL = unlimited
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One subscription per clinic
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL UNIQUE REFERENCES public.clinics(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.subscription_plans(id),
  status text NOT NULL DEFAULT 'pending_payment',
  asaas_customer_id text,
  asaas_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  canceled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Payment history
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  asaas_payment_id text UNIQUE,
  amount integer NOT NULL,
  status text NOT NULL,
  billing_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_clinic ON public.subscriptions(clinic_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_asaas_customer ON public.subscriptions(asaas_customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_clinic ON public.payments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_payments_subscription ON public.payments(subscription_id);

-- RLS
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Plans are readable by everyone (needed for public /planos page)
CREATE POLICY "subscription_plans_select" ON public.subscription_plans
  FOR SELECT USING (true);

-- Subscriptions: users can read/update their own clinic's subscription
CREATE POLICY "subscriptions_select" ON public.subscriptions
  FOR SELECT USING (
    clinic_id IN (SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "subscriptions_update" ON public.subscriptions
  FOR UPDATE USING (
    clinic_id IN (SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid())
  );

-- Payments: users can read their own clinic's payments
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT USING (
    clinic_id IN (SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid())
  );

-- Seed default plans
INSERT INTO public.subscription_plans (name, slug, price_monthly, max_patients, max_users, features) VALUES
  ('Starter', 'starter', 9900, 100, 3,
   '{"crm": true, "whatsapp": false, "api": false, "estoque": true, "financeiro": true, "agenda": true}'),
  ('Pro', 'pro', 19900, 500, 10,
   '{"crm": true, "whatsapp": true, "api": true, "estoque": true, "financeiro": true, "agenda": true}'),
  ('Enterprise', 'enterprise', 49900, null, null,
   '{"crm": true, "whatsapp": true, "api": true, "estoque": true, "financeiro": true, "agenda": true, "corporate": true}');

-- Grandfather existing clinics: give them active subscriptions so they are not blocked
INSERT INTO public.subscriptions (clinic_id, status, current_period_start)
SELECT id, 'active', now()
FROM public.clinics
WHERE id NOT IN (SELECT clinic_id FROM public.subscriptions);
