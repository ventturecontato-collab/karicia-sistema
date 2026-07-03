
CREATE OR REPLACE FUNCTION public.mark_messages_as_read(p_lead_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.lead_messages
  SET status = 'read'
  WHERE lead_id = p_lead_id
    AND direction = 'inbound'
    AND status != 'read';

  UPDATE public.leads
  SET unread_messages = 0
  WHERE id = p_lead_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
