
-- Expand professionals table with new columns
ALTER TABLE public.professionals
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS cpf text,
  ADD COLUMN IF NOT EXISTS rg text,
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS phone_primary text,
  ADD COLUMN IF NOT EXISTS phone_secondary text,
  ADD COLUMN IF NOT EXISTS email_personal text,
  ADD COLUMN IF NOT EXISTS email_professional text,
  ADD COLUMN IF NOT EXISTS address jsonb,
  ADD COLUMN IF NOT EXISTS professional_type text DEFAULT 'doctor',
  ADD COLUMN IF NOT EXISTS primary_specialty text,
  ADD COLUMN IF NOT EXISTS specialties text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS education jsonb DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS languages text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS biography text,
  ADD COLUMN IF NOT EXISTS professional_interests text,
  ADD COLUMN IF NOT EXISTS default_appointment_duration integer DEFAULT 60,
  ADD COLUMN IF NOT EXISTS appointments_interval integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_appointment_limit integer,
  ADD COLUMN IF NOT EXISTS default_price numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS prices_by_type jsonb,
  ADD COLUMN IF NOT EXISTS prices_by_specialty jsonb,
  ADD COLUMN IF NOT EXISTS employment_type text,
  ADD COLUMN IF NOT EXISTS payment_model text,
  ADD COLUMN IF NOT EXISTS payment_percentage numeric(5,2),
  ADD COLUMN IF NOT EXISTS payment_fixed_amount numeric(10,2),
  ADD COLUMN IF NOT EXISTS payment_monthly_salary numeric(10,2),
  ADD COLUMN IF NOT EXISTS payment_room_rental numeric(10,2),
  ADD COLUMN IF NOT EXISTS payment_notes text,
  ADD COLUMN IF NOT EXISTS accepts_private boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS accepts_insurance boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS accepted_insurances text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS inactive_reason text,
  ADD COLUMN IF NOT EXISTS inactive_notes text,
  ADD COLUMN IF NOT EXISTS inactivated_at timestamptz,
  ADD COLUMN IF NOT EXISTS show_on_website boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS accepts_new_patients boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS allows_online_booking boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS started_at date,
  ADD COLUMN IF NOT EXISTS internal_notes text;

-- Backfill full_name from name for existing records
UPDATE public.professionals SET full_name = name WHERE full_name IS NULL;

-- Create professional_registrations table
CREATE TABLE IF NOT EXISTS public.professional_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  council text NOT NULL,
  registration_number text NOT NULL,
  state text NOT NULL,
  rqe text,
  is_primary boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view professional_registrations"
  ON public.professional_registrations FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage professional_registrations"
  ON public.professional_registrations FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Create professional_schedules table
CREATE TABLE IF NOT EXISTS public.professional_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL,
  is_working boolean DEFAULT true,
  start_time time,
  end_time time,
  break_start_time time,
  break_end_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(professional_id, day_of_week)
);

ALTER TABLE public.professional_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view professional_schedules"
  ON public.professional_schedules FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage professional_schedules"
  ON public.professional_schedules FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Create schedule_blocks table
CREATE TABLE IF NOT EXISTS public.schedule_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  block_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  start_time time,
  end_time time,
  is_all_day boolean DEFAULT true,
  reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.schedule_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view schedule_blocks"
  ON public.schedule_blocks FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage schedule_blocks"
  ON public.schedule_blocks FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Create professional_certifications table
CREATE TABLE IF NOT EXISTS public.professional_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid NOT NULL REFERENCES public.professionals(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  title text NOT NULL,
  issuing_organization text,
  issue_year integer,
  certificate_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_certifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view professional_certifications"
  ON public.professional_certifications FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage professional_certifications"
  ON public.professional_certifications FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_prof_reg_professional ON public.professional_registrations(professional_id);
CREATE INDEX IF NOT EXISTS idx_prof_sched_professional ON public.professional_schedules(professional_id);
CREATE INDEX IF NOT EXISTS idx_sched_blocks_professional ON public.schedule_blocks(professional_id);
CREATE INDEX IF NOT EXISTS idx_sched_blocks_dates ON public.schedule_blocks(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_prof_cert_professional ON public.professional_certifications(professional_id);
CREATE INDEX IF NOT EXISTS idx_professionals_type ON public.professionals(professional_type);
