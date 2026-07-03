-- =============================================================================
-- MIGRATION: Platform admin setup
-- =============================================================================
-- 1. Adiciona coluna trial_ends_at e status 'trialing' em subscriptions
-- 2. Cria helper function is_platform_admin()
-- 3. Cria policies "platform_admin sees all" em todas as tabelas relevantes
--    (OR adicional, não substitui as existentes)
-- 4. Promove ventture.contato@gmail.com para platform_admin
-- =============================================================================

-- 1. Trial em subscriptions ----------------------------------------------------
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;

-- Atualiza CHECK do status para incluir 'trialing'
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('pending_payment','trialing','active','past_due','canceled','expired'));

CREATE INDEX IF NOT EXISTS idx_subscriptions_trial_ends_at
  ON public.subscriptions(trial_ends_at)
  WHERE status = 'trialing';

-- 2. Helper function ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'platform_admin'::public.app_role
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- 3. Policies "platform_admin sees all" --------------------------------------
-- Padrão: nova policy NOMINAL (não substitui as existentes; PostgREST/RLS
-- aplica OR entre policies da mesma operação na mesma tabela).

-- clinics
DROP POLICY IF EXISTS "platform_admin_all_clinics" ON public.clinics;
CREATE POLICY "platform_admin_all_clinics" ON public.clinics
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- profiles
DROP POLICY IF EXISTS "platform_admin_all_profiles" ON public.profiles;
CREATE POLICY "platform_admin_all_profiles" ON public.profiles
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- user_roles
DROP POLICY IF EXISTS "platform_admin_all_user_roles" ON public.user_roles;
CREATE POLICY "platform_admin_all_user_roles" ON public.user_roles
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- subscriptions
DROP POLICY IF EXISTS "platform_admin_all_subscriptions" ON public.subscriptions;
CREATE POLICY "platform_admin_all_subscriptions" ON public.subscriptions
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- payments
DROP POLICY IF EXISTS "platform_admin_all_payments" ON public.payments;
CREATE POLICY "platform_admin_all_payments" ON public.payments
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- subscription_plans (já tem SELECT público; admin pode escrever)
DROP POLICY IF EXISTS "platform_admin_write_plans" ON public.subscription_plans;
CREATE POLICY "platform_admin_write_plans" ON public.subscription_plans
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- user_clinic_assignments (multi-clinic moderno)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_clinic_assignments'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "platform_admin_all_uca" ON public.user_clinic_assignments';
    EXECUTE 'CREATE POLICY "platform_admin_all_uca" ON public.user_clinic_assignments
      FOR ALL USING (public.is_platform_admin())
      WITH CHECK (public.is_platform_admin())';
  END IF;
END $$;

-- corporate_groups
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'corporate_groups'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "platform_admin_all_corporate" ON public.corporate_groups';
    EXECUTE 'CREATE POLICY "platform_admin_all_corporate" ON public.corporate_groups
      FOR ALL USING (public.is_platform_admin())
      WITH CHECK (public.is_platform_admin())';
  END IF;
END $$;

-- 4. Promove ventture.contato@gmail.com (idempotente) ------------------------
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'platform_admin'::public.app_role
FROM auth.users u
WHERE u.email = 'ventture.contato@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = u.id
      AND role = 'platform_admin'::public.app_role
  );

-- =============================================================================
-- Notas:
-- - SubscriptionGuard no front respeitará 'trialing' + trial_ends_at > now()
-- - Webhook Asaas em server/routes/billing.js NÃO precisa mudar (não toca trial)
-- - Quando o admin cria uma clínica em trial via /admin/clinicas/nova (Fase 3),
--   define status='trialing' + trial_ends_at = now() + interval '1 month' ou '12 months'
-- =============================================================================
