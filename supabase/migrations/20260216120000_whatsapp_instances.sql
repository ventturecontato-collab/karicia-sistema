-- WhatsApp integration via uazapi

-- Table: whatsapp_instances (one per clinic)
CREATE TABLE IF NOT EXISTS public.whatsapp_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  instance_name text NOT NULL,
  api_url text NOT NULL,
  api_token text NOT NULL,
  session_key text NOT NULL,
  status text NOT NULL DEFAULT 'disconnected',
  phone_number text,
  qr_code text,
  webhook_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(clinic_id)
);

ALTER TABLE public.whatsapp_instances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view whatsapp_instances"
  ON public.whatsapp_instances FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

CREATE POLICY "Gestao can manage whatsapp_instances"
  ON public.whatsapp_instances FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'));

-- Add whatsapp_message_id to lead_messages for tracking delivery status
ALTER TABLE public.lead_messages ADD COLUMN IF NOT EXISTS whatsapp_message_id text;

-- Enable realtime for whatsapp_instances (status updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_instances;
