
-- Alter patients table with new columns
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo',
  ADD COLUMN IF NOT EXISTS rg text,
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS secondary_phone text,
  ADD COLUMN IF NOT EXISTS cep text,
  ADD COLUMN IF NOT EXISTS address_number text,
  ADD COLUMN IF NOT EXISTS address_complement text,
  ADD COLUMN IF NOT EXISTS neighborhood text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text;

-- Emergency contacts
CREATE TABLE public.emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  name text NOT NULL,
  relationship text,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view emergency_contacts" ON public.emergency_contacts FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage emergency_contacts" ON public.emergency_contacts FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Patient insurance
CREATE TABLE public.patient_insurance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  provider text NOT NULL,
  card_number text,
  expiry_date date,
  plan_type text,
  card_image_urls text[] DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.patient_insurance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view patient_insurance" ON public.patient_insurance FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage patient_insurance" ON public.patient_insurance FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Anamnesis
CREATE TABLE public.anamnesis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  content jsonb NOT NULL DEFAULT '{}',
  updated_by uuid REFERENCES auth.users(id),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.anamnesis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view anamnesis" ON public.anamnesis FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage anamnesis" ON public.anamnesis FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Anamnesis history
CREATE TABLE public.anamnesis_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anamnesis_id uuid NOT NULL REFERENCES public.anamnesis(id) ON DELETE CASCADE,
  content jsonb NOT NULL,
  edited_by uuid REFERENCES auth.users(id),
  edited_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.anamnesis_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view anamnesis_history" ON public.anamnesis_history FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.anamnesis a WHERE a.id = anamnesis_id AND a.clinic_id = get_user_clinic_id(auth.uid()))
);
CREATE POLICY "Gestao/Medico can manage anamnesis_history" ON public.anamnesis_history FOR ALL USING (
  EXISTS (SELECT 1 FROM public.anamnesis a WHERE a.id = anamnesis_id AND a.clinic_id = get_user_clinic_id(auth.uid()))
  AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico'))
);

-- Consultations (extends appointments)
CREATE TABLE public.consultations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  chief_complaint text,
  notes text,
  exam_requests text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view consultations" ON public.consultations FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage consultations" ON public.consultations FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Prescriptions
CREATE TABLE public.prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  professional_id uuid REFERENCES auth.users(id),
  appointment_id uuid REFERENCES public.appointments(id),
  medications jsonb DEFAULT '[]',
  general_notes text,
  status text NOT NULL DEFAULT 'rascunho',
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view prescriptions" ON public.prescriptions FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage prescriptions" ON public.prescriptions FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Patient exams
CREATE TABLE public.patient_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id),
  exam_type text NOT NULL,
  exam_date date NOT NULL DEFAULT CURRENT_DATE,
  requesting_doctor text,
  file_url text,
  file_name text,
  file_size integer,
  observations text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.patient_exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic members can view patient_exams" ON public.patient_exams FOR SELECT USING (clinic_id = get_user_clinic_id(auth.uid()));
CREATE POLICY "Gestao/Medico can manage patient_exams" ON public.patient_exams FOR ALL USING (clinic_id = get_user_clinic_id(auth.uid()) AND (has_role(auth.uid(), 'gestao') OR has_role(auth.uid(), 'medico')));

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('patient-files', 'patient-files', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('prescriptions', 'prescriptions', false) ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Authenticated users can upload patient files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'patient-files' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can view patient files" ON storage.objects FOR SELECT USING (bucket_id = 'patient-files' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can delete patient files" ON storage.objects FOR DELETE USING (bucket_id = 'patient-files' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can upload prescriptions" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'prescriptions' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated users can view prescriptions" ON storage.objects FOR SELECT USING (bucket_id = 'prescriptions' AND auth.role() = 'authenticated');

-- Update triggers for new tables
CREATE TRIGGER update_emergency_contacts_updated_at BEFORE UPDATE ON public.emergency_contacts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_patient_insurance_updated_at BEFORE UPDATE ON public.patient_insurance FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_anamnesis_updated_at BEFORE UPDATE ON public.anamnesis FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_consultations_updated_at BEFORE UPDATE ON public.consultations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_prescriptions_updated_at BEFORE UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_patient_exams_updated_at BEFORE UPDATE ON public.patient_exams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
