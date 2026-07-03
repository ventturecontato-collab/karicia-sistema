-- =============================================================================
-- MIGRATION: Audit logs + error logs (platform admin)
-- =============================================================================
-- 1. Tabela audit_logs: registra acoes criticas (criar/cancelar clinica,
--    mudar plano, alterar role, etc.)
-- 2. Tabela error_logs: erros do front-end e back-end consolidados
-- 3. Triggers em clinics, subscriptions, user_roles para auto-popular
-- 4. RPC publica log_error para o front-end registrar erros via supabase.rpc
-- 5. RLS: somente platform_admin le; insert via triggers/SECURITY DEFINER
-- =============================================================================

-- 1. audit_logs ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email text,
  action text NOT NULL,
  entity_type text,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action
  ON public.audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user
  ON public.audit_logs (user_id);

-- 2. error_logs ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level text NOT NULL DEFAULT 'error',
  message text NOT NULL,
  stack text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE SET NULL,
  url text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT error_logs_level_check CHECK (level IN ('error', 'warning', 'info'))
);

CREATE INDEX IF NOT EXISTS idx_error_logs_created_at
  ON public.error_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_level
  ON public.error_logs (level);
CREATE INDEX IF NOT EXISTS idx_error_logs_user
  ON public.error_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_error_logs_clinic
  ON public.error_logs (clinic_id);

-- 3. RLS ---------------------------------------------------------------------
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admin_select_audit_logs" ON public.audit_logs;
CREATE POLICY "platform_admin_select_audit_logs" ON public.audit_logs
  FOR SELECT USING (public.is_platform_admin());

DROP POLICY IF EXISTS "platform_admin_select_error_logs" ON public.error_logs;
CREATE POLICY "platform_admin_select_error_logs" ON public.error_logs
  FOR SELECT USING (public.is_platform_admin());

-- INSERT vai via SECURITY DEFINER functions; bloquear inserts diretos de
-- usuarios autenticados normais (somente platform_admin pode inserir
-- diretamente, o que e raro mas util para correcoes).
DROP POLICY IF EXISTS "platform_admin_insert_audit_logs" ON public.audit_logs;
CREATE POLICY "platform_admin_insert_audit_logs" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "platform_admin_insert_error_logs" ON public.error_logs;
CREATE POLICY "platform_admin_insert_error_logs" ON public.error_logs
  FOR INSERT WITH CHECK (public.is_platform_admin());

-- 4. Helper para inserir audit log de dentro de triggers --------------------
CREATE OR REPLACE FUNCTION public._write_audit_log(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_user_email text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NOT NULL THEN
    SELECT email INTO v_user_email
    FROM auth.users
    WHERE id = v_user_id
    LIMIT 1;
  END IF;

  INSERT INTO public.audit_logs (
    user_id, user_email, action, entity_type, entity_id, metadata
  ) VALUES (
    v_user_id, v_user_email, p_action, p_entity_type, p_entity_id, COALESCE(p_metadata, '{}'::jsonb)
  );
EXCEPTION WHEN OTHERS THEN
  -- nunca falhar a operacao por causa de log
  NULL;
END;
$$;

-- 5. Triggers em clinics ------------------------------------------------------
CREATE OR REPLACE FUNCTION public._audit_clinics_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public._write_audit_log(
      'clinic.created',
      'clinic',
      NEW.id,
      jsonb_build_object('name', NEW.name, 'cnpj', NEW.cnpj, 'status', NEW.status)
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM public._write_audit_log(
        'clinic.status_changed',
        'clinic',
        NEW.id,
        jsonb_build_object('from', OLD.status, 'to', NEW.status, 'name', NEW.name)
      );
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public._write_audit_log(
      'clinic.deleted',
      'clinic',
      OLD.id,
      jsonb_build_object('name', OLD.name)
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS audit_clinics_trigger ON public.clinics;
CREATE TRIGGER audit_clinics_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.clinics
  FOR EACH ROW EXECUTE FUNCTION public._audit_clinics_trigger();

-- 6. Triggers em subscriptions -----------------------------------------------
CREATE OR REPLACE FUNCTION public._audit_subscriptions_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM public._write_audit_log(
        'subscription.status_changed',
        'subscription',
        NEW.id,
        jsonb_build_object('clinic_id', NEW.clinic_id, 'from', OLD.status, 'to', NEW.status)
      );
    END IF;
    IF NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
      PERFORM public._write_audit_log(
        'subscription.plan_changed',
        'subscription',
        NEW.id,
        jsonb_build_object('clinic_id', NEW.clinic_id, 'from_plan', OLD.plan_id, 'to_plan', NEW.plan_id)
      );
    END IF;
    IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at THEN
      PERFORM public._write_audit_log(
        'subscription.trial_changed',
        'subscription',
        NEW.id,
        jsonb_build_object('clinic_id', NEW.clinic_id, 'from', OLD.trial_ends_at, 'to', NEW.trial_ends_at)
      );
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS audit_subscriptions_trigger ON public.subscriptions;
CREATE TRIGGER audit_subscriptions_trigger
  AFTER UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public._audit_subscriptions_trigger();

-- 7. Triggers em user_roles --------------------------------------------------
CREATE OR REPLACE FUNCTION public._audit_user_roles_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public._write_audit_log(
      'user.role_granted',
      'user_role',
      NEW.id,
      jsonb_build_object('user_id', NEW.user_id, 'role', NEW.role::text)
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public._write_audit_log(
      'user.role_revoked',
      'user_role',
      OLD.id,
      jsonb_build_object('user_id', OLD.user_id, 'role', OLD.role::text)
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS audit_user_roles_trigger ON public.user_roles;
CREATE TRIGGER audit_user_roles_trigger
  AFTER INSERT OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public._audit_user_roles_trigger();

-- 8. RPC publica log_error (frontend chama via supabase.rpc) ----------------
CREATE OR REPLACE FUNCTION public.log_error(
  p_message text,
  p_level text DEFAULT 'error',
  p_stack text DEFAULT NULL,
  p_context jsonb DEFAULT '{}'::jsonb,
  p_url text DEFAULT NULL,
  p_user_agent text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_clinic_id uuid;
  v_id uuid;
  v_level text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NOT NULL THEN
    SELECT clinic_id INTO v_clinic_id
    FROM public.profiles
    WHERE user_id = v_user_id
    LIMIT 1;
  END IF;

  v_level := COALESCE(p_level, 'error');
  IF v_level NOT IN ('error', 'warning', 'info') THEN
    v_level := 'error';
  END IF;

  INSERT INTO public.error_logs (
    user_id, clinic_id, level, message, stack, context, url, user_agent
  ) VALUES (
    v_user_id,
    v_clinic_id,
    v_level,
    LEFT(COALESCE(p_message, '(no message)'), 4000),
    LEFT(COALESCE(p_stack, ''), 8000),
    COALESCE(p_context, '{}'::jsonb),
    LEFT(COALESCE(p_url, ''), 1000),
    LEFT(COALESCE(p_user_agent, ''), 500)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_error(text, text, text, jsonb, text, text) TO authenticated, anon;
