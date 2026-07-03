-- =============================================================================
-- MIGRATION: Multi-Unit Corporate Management + Multi-Level Permissions
-- Safe, backward-compatible. Existing single-clinic users unaffected.
-- =============================================================================

-- 1. Enum values already added in 20260217_corporate_enum_values.sql

-- 2. Corporate groups table (holdings/networks)
CREATE TABLE IF NOT EXISTS public.corporate_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  cnpj TEXT,
  logo_url TEXT,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.corporate_groups ENABLE ROW LEVEL SECURITY;

-- 3. Extend clinics table
ALTER TABLE public.clinics
  ADD COLUMN IF NOT EXISTS corporate_group_id UUID REFERENCES public.corporate_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ativa',
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT;

CREATE INDEX IF NOT EXISTS idx_clinics_corporate_group ON public.clinics(corporate_group_id);

-- 4. User-Clinic assignments (multi-clinic junction table)
-- A user can be assigned to multiple clinics with specific roles.
-- For corporate-level roles, clinic_id can be NULL and corporate_group_id is set.
CREATE TABLE IF NOT EXISTS public.user_clinic_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  clinic_id UUID REFERENCES public.clinics(id) ON DELETE CASCADE,
  corporate_group_id UUID REFERENCES public.corporate_groups(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'usuario',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, clinic_id, role),
  CONSTRAINT valid_assignment CHECK (clinic_id IS NOT NULL OR corporate_group_id IS NOT NULL)
);
ALTER TABLE public.user_clinic_assignments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_uca_user ON public.user_clinic_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_uca_clinic ON public.user_clinic_assignments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_uca_corp_group ON public.user_clinic_assignments(corporate_group_id);

-- 5. Add active_clinic_id to profiles (currently selected clinic in UI)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS active_clinic_id UUID REFERENCES public.clinics(id) ON DELETE SET NULL;

-- 6. Replace get_user_clinic_id — backward compatible
-- Returns active_clinic_id if set, otherwise falls back to clinic_id
CREATE OR REPLACE FUNCTION public.get_user_clinic_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(active_clinic_id, clinic_id)
  FROM public.profiles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- 7. New: get ALL clinic IDs a user can access (for corporate views)
CREATE OR REPLACE FUNCTION public.get_user_clinic_ids(_user_id UUID)
RETURNS UUID[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result UUID[];
  direct_clinics UUID[];
  corp_clinics UUID[];
  profile_clinic UUID;
BEGIN
  -- Direct clinic assignments
  SELECT COALESCE(array_agg(DISTINCT uca.clinic_id) FILTER (WHERE uca.clinic_id IS NOT NULL), ARRAY[]::UUID[])
  INTO direct_clinics
  FROM public.user_clinic_assignments uca
  WHERE uca.user_id = _user_id;

  -- Corporate group: all clinics in the group (for admin_corporativo/diretor)
  SELECT COALESCE(array_agg(DISTINCT c.id), ARRAY[]::UUID[])
  INTO corp_clinics
  FROM public.clinics c
  WHERE c.corporate_group_id IN (
    SELECT uca.corporate_group_id
    FROM public.user_clinic_assignments uca
    WHERE uca.user_id = _user_id
      AND uca.corporate_group_id IS NOT NULL
      AND uca.role IN ('admin_corporativo', 'diretor')
  );

  -- Profile's own clinic (legacy)
  SELECT clinic_id INTO profile_clinic
  FROM public.profiles
  WHERE user_id = _user_id;

  -- Merge all
  result := direct_clinics || corp_clinics;
  IF profile_clinic IS NOT NULL AND NOT (profile_clinic = ANY(result)) THEN
    result := result || ARRAY[profile_clinic];
  END IF;

  RETURN result;
END;
$$;

-- 8. New: check if user has corporate-level access
CREATE OR REPLACE FUNCTION public.is_corporate_user(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_clinic_assignments
    WHERE user_id = _user_id
      AND role IN ('admin_corporativo', 'diretor')
      AND corporate_group_id IS NOT NULL
  )
$$;

-- 9. New: get user's corporate group id
CREATE OR REPLACE FUNCTION public.get_user_corporate_group_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT corporate_group_id
  FROM public.user_clinic_assignments
  WHERE user_id = _user_id
    AND corporate_group_id IS NOT NULL
  LIMIT 1
$$;

-- 10. Expand has_role — checks BOTH legacy user_roles AND new assignments
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
  OR EXISTS (
    SELECT 1 FROM public.user_clinic_assignments
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 11. New: set active clinic (called from frontend via RPC)
CREATE OR REPLACE FUNCTION public.set_active_clinic(_clinic_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id UUID := auth.uid();
BEGIN
  -- Verify user has access to this clinic
  IF _clinic_id IS NOT NULL AND NOT (
    _clinic_id = ANY(public.get_user_clinic_ids(_user_id))
  ) THEN
    RAISE EXCEPTION 'User does not have access to this clinic';
  END IF;

  UPDATE public.profiles
  SET active_clinic_id = _clinic_id, updated_at = now()
  WHERE user_id = _user_id;
END;
$$;

-- 12. RLS for corporate_groups
CREATE POLICY "Users can view their corporate group"
  ON public.corporate_groups FOR SELECT
  USING (
    id IN (
      SELECT corporate_group_id FROM public.user_clinic_assignments
      WHERE user_id = auth.uid() AND corporate_group_id IS NOT NULL
    )
    OR id IN (
      SELECT corporate_group_id FROM public.clinics
      WHERE id = public.get_user_clinic_id(auth.uid()) AND corporate_group_id IS NOT NULL
    )
  );

CREATE POLICY "Admin corporativo can manage corporate group"
  ON public.corporate_groups FOR ALL
  USING (
    id IN (
      SELECT corporate_group_id FROM public.user_clinic_assignments
      WHERE user_id = auth.uid() AND role = 'admin_corporativo'
    )
  );

-- 13. RLS for user_clinic_assignments
CREATE POLICY "Users can view own assignments"
  ON public.user_clinic_assignments FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Corporate admins can view group assignments"
  ON public.user_clinic_assignments FOR SELECT
  USING (
    corporate_group_id IN (
      SELECT uca.corporate_group_id FROM public.user_clinic_assignments uca
      WHERE uca.user_id = auth.uid() AND uca.role = 'admin_corporativo'
    )
    OR clinic_id IN (
      SELECT uca.clinic_id FROM public.user_clinic_assignments uca
      WHERE uca.user_id = auth.uid() AND uca.role IN ('admin_corporativo', 'gestor_unidade')
    )
  );

CREATE POLICY "Corporate admins can manage assignments"
  ON public.user_clinic_assignments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_clinic_assignments uca
      WHERE uca.user_id = auth.uid() AND uca.role = 'admin_corporativo'
    )
  );

-- 14. Update clinics RLS — allow corporate users to see all group clinics
DROP POLICY IF EXISTS "Users can view own clinic" ON public.clinics;

CREATE POLICY "Users can view accessible clinics" ON public.clinics
  FOR SELECT USING (
    id = public.get_user_clinic_id(auth.uid())
    OR id IN (
      SELECT uca.clinic_id FROM public.user_clinic_assignments uca
      WHERE uca.user_id = auth.uid() AND uca.clinic_id IS NOT NULL
    )
    OR (
      corporate_group_id IS NOT NULL
      AND corporate_group_id IN (
        SELECT uca.corporate_group_id FROM public.user_clinic_assignments uca
        WHERE uca.user_id = auth.uid() AND uca.role IN ('admin_corporativo', 'diretor')
      )
    )
  );

-- 15. Seed: migrate existing users into user_clinic_assignments
INSERT INTO public.user_clinic_assignments (user_id, clinic_id, role, is_primary)
SELECT
  p.user_id,
  p.clinic_id,
  ur.role,
  true
FROM public.profiles p
JOIN public.user_roles ur ON ur.user_id = p.user_id
WHERE p.clinic_id IS NOT NULL
ON CONFLICT (user_id, clinic_id, role) DO NOTHING;

-- 16. Triggers for updated_at
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_corporate_groups_updated_at') THEN
    CREATE TRIGGER update_corporate_groups_updated_at
      BEFORE UPDATE ON public.corporate_groups
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_user_clinic_assignments_updated_at') THEN
    CREATE TRIGGER update_user_clinic_assignments_updated_at
      BEFORE UPDATE ON public.user_clinic_assignments
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;
