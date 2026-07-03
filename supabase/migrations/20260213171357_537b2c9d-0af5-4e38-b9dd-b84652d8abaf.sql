
-- Expand consultations table with clinical fields
ALTER TABLE public.consultations
  ADD COLUMN IF NOT EXISTS professional_id uuid REFERENCES public.professionals(id),
  ADD COLUMN IF NOT EXISTS patient_id uuid REFERENCES public.patients(id),
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS finished_at timestamptz,
  ADD COLUMN IF NOT EXISTS history_current_disease text,
  ADD COLUMN IF NOT EXISTS past_history text,
  ADD COLUMN IF NOT EXISTS current_medications text,
  ADD COLUMN IF NOT EXISTS allergies text,
  ADD COLUMN IF NOT EXISTS physical_exam jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS physical_exam_general text,
  ADD COLUMN IF NOT EXISTS physical_exam_specific text,
  ADD COLUMN IF NOT EXISTS diagnoses jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS conduct text,
  ADD COLUMN IF NOT EXISTS patient_orientations text,
  ADD COLUMN IF NOT EXISTS return_needed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS return_date date,
  ADD COLUMN IF NOT EXISTS exams_requested boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS value numeric,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS financial_transaction_id uuid REFERENCES public.financial_transactions(id);

-- Create consultation_timeline table
CREATE TABLE IF NOT EXISTS public.consultation_timeline (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  event_type text NOT NULL,
  description text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.consultation_timeline ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view consultation_timeline"
  ON public.consultation_timeline FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao/Medico can manage consultation_timeline"
  ON public.consultation_timeline FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico'))
  );

-- Create consultation_attachments table
CREATE TABLE IF NOT EXISTS public.consultation_attachments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_size integer,
  file_type text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.consultation_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view consultation_attachments"
  ON public.consultation_attachments FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao/Medico can manage consultation_attachments"
  ON public.consultation_attachments FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico'))
  );

-- Create consultation_signatures table
CREATE TABLE IF NOT EXISTS public.consultation_signatures (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  signer_type text NOT NULL,
  signer_name text NOT NULL,
  signer_document text,
  signature_data text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.consultation_signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view consultation_signatures"
  ON public.consultation_signatures FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao/Medico can manage consultation_signatures"
  ON public.consultation_signatures FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico'))
  );
