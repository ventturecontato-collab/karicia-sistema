-- Acesso por usuário a features (override do preset por papel).
-- Sem linha → vale o preset do papel (catálogo em src/config/features.ts).

CREATE TABLE IF NOT EXISTS public.user_feature_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  feature_key text NOT NULL,
  enabled boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, clinic_id, feature_key)
);

ALTER TABLE public.user_feature_access ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ufa_user_clinic
  ON public.user_feature_access (user_id, clinic_id);

DROP TRIGGER IF EXISTS update_user_feature_access_updated_at ON public.user_feature_access;
CREATE TRIGGER update_user_feature_access_updated_at
  BEFORE UPDATE ON public.user_feature_access
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 1) Usuário lê os próprios overrides.
DROP POLICY IF EXISTS "ufa_select_own" ON public.user_feature_access;
CREATE POLICY "ufa_select_own" ON public.user_feature_access
  FOR SELECT USING (user_id = auth.uid());

-- 2) Gestão da clínica gerencia overrides da própria clínica (ativa).
DROP POLICY IF EXISTS "ufa_manage_clinic" ON public.user_feature_access;
CREATE POLICY "ufa_manage_clinic" ON public.user_feature_access
  FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  )
  WITH CHECK (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- 3) platform_admin tudo.
DROP POLICY IF EXISTS "ufa_platform_admin" ON public.user_feature_access;
CREATE POLICY "ufa_platform_admin" ON public.user_feature_access
  FOR ALL USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
