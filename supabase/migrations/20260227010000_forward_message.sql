-- Coluna para rastrear mensagens encaminhadas
ALTER TABLE public.lead_messages
ADD COLUMN IF NOT EXISTS forwarded_from_message_id uuid REFERENCES public.lead_messages(id) ON DELETE SET NULL;
