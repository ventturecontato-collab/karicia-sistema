
-- =============================================
-- CRM Module: Expand leads + create new tables
-- =============================================

-- 1. Expand leads table
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'media',
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS converted_patient_id uuid REFERENCES public.patients(id),
  ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS estimated_value numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS conversion_probability integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expected_conversion_date date,
  ADD COLUMN IF NOT EXISTS objections text,
  ADD COLUMN IF NOT EXISTS services_of_interest text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS last_interaction_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS unread_messages integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loss_reason text;

-- 2. Create pipeline_stages table
CREATE TABLE public.pipeline_stages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6',
  position integer NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view pipeline_stages"
  ON public.pipeline_stages FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

CREATE POLICY "Gestao can manage pipeline_stages"
  ON public.pipeline_stages FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

-- 3. Create lead_timeline table
CREATE TABLE public.lead_timeline (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  description text NOT NULL,
  metadata jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_timeline ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view lead_timeline"
  ON public.lead_timeline FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

CREATE POLICY "Gestao can manage lead_timeline"
  ON public.lead_timeline FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

-- 4. Create lead_messages table
CREATE TABLE public.lead_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'outbound',
  content text NOT NULL,
  message_type text NOT NULL DEFAULT 'text',
  channel text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'sent',
  sent_by uuid,
  is_ai_generated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view lead_messages"
  ON public.lead_messages FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

CREATE POLICY "Gestao can manage lead_messages"
  ON public.lead_messages FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

-- 5. Create lead_notes table
CREATE TABLE public.lead_notes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view lead_notes"
  ON public.lead_notes FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

CREATE POLICY "Gestao can manage lead_notes"
  ON public.lead_notes FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

-- 6. Seed function for default pipeline stages
CREATE OR REPLACE FUNCTION public.seed_default_pipeline_stages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.pipeline_stages (clinic_id, name, color, position, is_default) VALUES
    (NEW.id, 'Novo Lead', '#93c5fd', 0, true),
    (NEW.id, 'Em Contato', '#3b82f6', 1, true),
    (NEW.id, 'Aguardando Retorno', '#fbbf24', 2, true),
    (NEW.id, 'Agendado', '#86efac', 3, true),
    (NEW.id, 'Convertido', '#22c55e', 4, true),
    (NEW.id, 'Perdido', '#ef4444', 5, true);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_seed_pipeline_stages
  AFTER INSERT ON public.clinics
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_default_pipeline_stages();

-- Enable realtime for lead_messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.lead_messages;
