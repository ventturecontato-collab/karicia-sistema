
-- Add complementary columns to appointments
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS appointment_type text,
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS internal_notes text,
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid;

-- Create professionals table
CREATE TABLE IF NOT EXISTS public.professionals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  user_id uuid,
  name text NOT NULL,
  specialty text,
  color_hex text DEFAULT '#3B82F6',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.professionals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view professionals"
  ON public.professionals FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage professionals"
  ON public.professionals FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Create appointment_status_history table
CREATE TABLE IF NOT EXISTS public.appointment_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  changed_by uuid,
  notes text,
  changed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.appointment_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view status history"
  ON public.appointment_status_history FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = appointment_status_history.appointment_id
    AND a.clinic_id = get_user_clinic_id(auth.uid())
  ));

CREATE POLICY "Gestao/Medico can manage status history"
  ON public.appointment_status_history FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.appointments a
      WHERE a.id = appointment_status_history.appointment_id
      AND a.clinic_id = get_user_clinic_id(auth.uid())
    )
    AND (has_role(auth.uid(), 'gestao'::app_role) OR has_role(auth.uid(), 'medico'::app_role))
  );

-- Performance indices
CREATE INDEX IF NOT EXISTS idx_appointments_date_clinic ON public.appointments(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_appointments_professional_date ON public.appointments(professional_id, date);
CREATE INDEX IF NOT EXISTS idx_professionals_clinic ON public.professionals(clinic_id, is_active);

-- Trigger for professionals updated_at
CREATE TRIGGER update_professionals_updated_at
  BEFORE UPDATE ON public.professionals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
