-- Add reply_to_message_id column to lead_messages for quote-reply support
ALTER TABLE public.lead_messages
  ADD COLUMN IF NOT EXISTS reply_to_message_id uuid REFERENCES public.lead_messages(id);

-- Ensure media_url column exists (may already exist from previous migrations)
ALTER TABLE public.lead_messages
  ADD COLUMN IF NOT EXISTS media_url text;

-- Create message_reactions table
CREATE TABLE IF NOT EXISTS public.message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.lead_messages(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  reacted_by uuid REFERENCES auth.users(id),
  whatsapp_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(message_id, reacted_by)
);

ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view reactions for their clinic"
  ON public.message_reactions FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage reactions for their clinic"
  ON public.message_reactions FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_message_reactions_message_id
  ON public.message_reactions(message_id);

CREATE INDEX IF NOT EXISTS idx_lead_messages_reply_to
  ON public.lead_messages(reply_to_message_id)
  WHERE reply_to_message_id IS NOT NULL;

-- Enable realtime for reactions
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
