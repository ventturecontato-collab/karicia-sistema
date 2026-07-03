-- Catálogo de convênios por clínica (espelha dental_procedures_catalog).

CREATE TABLE IF NOT EXISTS public.convenios_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, name)
);

ALTER TABLE public.convenios_catalog ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_convenios_clinic ON public.convenios_catalog(clinic_id);

DROP TRIGGER IF EXISTS set_convenios_updated_at ON public.convenios_catalog;
CREATE TRIGGER set_convenios_updated_at
  BEFORE UPDATE ON public.convenios_catalog
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Qualquer membro da clínica vê (para usar no select)
DROP POLICY IF EXISTS "Users can view convenios for their clinic" ON public.convenios_catalog;
CREATE POLICY "Users can view convenios for their clinic" ON public.convenios_catalog
  FOR SELECT USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- Gestão/médico/admins da clínica gerenciam
DROP POLICY IF EXISTS "Clinic staff manage convenios" ON public.convenios_catalog;
CREATE POLICY "Clinic staff manage convenios" ON public.convenios_catalog
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND (
    public.has_role(auth.uid(), 'gestao'::public.app_role)
    OR public.has_role(auth.uid(), 'medico'::public.app_role)
    OR public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
    OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
    OR public.has_role(auth.uid(), 'diretor'::public.app_role)
  ))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND (
    public.has_role(auth.uid(), 'gestao'::public.app_role)
    OR public.has_role(auth.uid(), 'medico'::public.app_role)
    OR public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
    OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
    OR public.has_role(auth.uid(), 'diretor'::public.app_role)
  ));

-- platform_admin gerencia qualquer clínica
DROP POLICY IF EXISTS "Platform admin manage convenios" ON public.convenios_catalog;
CREATE POLICY "Platform admin manage convenios" ON public.convenios_catalog
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
