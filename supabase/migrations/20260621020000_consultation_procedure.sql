-- Procedimento na consulta + amplia quem cadastra procedimentos.

-- 1) FK opcional do procedimento na consulta
ALTER TABLE public.consultations
  ADD COLUMN IF NOT EXISTS procedure_id uuid
  REFERENCES public.dental_procedures_catalog(id) ON DELETE SET NULL;

-- 2) Admins da clínica podem gerenciar procedimentos (gestao/medico já podem)
DROP POLICY IF EXISTS "Clinic admins manage dental procedures" ON public.dental_procedures_catalog;
CREATE POLICY "Clinic admins manage dental procedures" ON public.dental_procedures_catalog
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND (
    public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
    OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
    OR public.has_role(auth.uid(), 'diretor'::public.app_role)
  ))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND (
    public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
    OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
    OR public.has_role(auth.uid(), 'diretor'::public.app_role)
  ));

-- 3) platform_admin gerencia procedimentos de qualquer clínica
DROP POLICY IF EXISTS "Platform admin manage dental procedures" ON public.dental_procedures_catalog;
CREATE POLICY "Platform admin manage dental procedures" ON public.dental_procedures_catalog
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
