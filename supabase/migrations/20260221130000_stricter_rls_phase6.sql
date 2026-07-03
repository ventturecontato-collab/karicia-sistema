-- ============================================================
-- Phase 6 - Stricter RLS on dental and inventory tables
-- Write policies now require 'gestao' or 'medico' role
-- Read policies remain clinic-scoped for all authenticated users
-- ============================================================

-- 1. Dental procedures catalog — restrict writes
DROP POLICY IF EXISTS "Users can manage dental procedures for their clinic" ON public.dental_procedures_catalog;
CREATE POLICY "Gestao/Medico can manage dental procedures"
  ON public.dental_procedures_catalog FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'medico'::public.app_role)
    )
  );

-- 2. Odontograms — restrict writes
DROP POLICY IF EXISTS "Users can manage odontograms for their clinic" ON public.odontograms;
CREATE POLICY "Gestao/Medico can manage odontograms"
  ON public.odontograms FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'medico'::public.app_role)
    )
  );

-- 3. Tooth conditions — restrict writes
DROP POLICY IF EXISTS "Users can manage tooth conditions via odontogram" ON public.tooth_conditions;
CREATE POLICY "Gestao/Medico can manage tooth conditions"
  ON public.tooth_conditions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'medico'::public.app_role)
    )
  );

-- 4. Odontogram history — restrict writes
DROP POLICY IF EXISTS "Users can manage odontogram history via odontogram" ON public.odontogram_history;
CREATE POLICY "Gestao/Medico can manage odontogram history"
  ON public.odontogram_history FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.odontograms o
      WHERE o.id = odontogram_id
      AND o.clinic_id = public.get_user_clinic_id(auth.uid())
    )
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'medico'::public.app_role)
    )
  );

-- 5. Recalls — restrict writes
DROP POLICY IF EXISTS "Users can manage recalls for their clinic" ON public.patient_recalls;
CREATE POLICY "Gestao/Medico can manage recalls"
  ON public.patient_recalls FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'medico'::public.app_role)
    )
  );

-- 6. Inventory items — restrict writes
DROP POLICY IF EXISTS "Authorized users can manage inventory" ON public.inventory_items;
CREATE POLICY "Gestao can manage inventory"
  ON public.inventory_items FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  );
