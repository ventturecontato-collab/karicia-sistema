-- RPC para buscar a última mensagem de cada lead da clínica (1 query, usa índice composto)
CREATE OR REPLACE FUNCTION public.get_leads_last_messages(p_clinic_id uuid)
RETURNS TABLE(lead_id uuid, last_message_content text, last_message_direction text)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT DISTINCT ON (lead_id)
    lead_id,
    LEFT(content, 80) AS last_message_content,
    direction AS last_message_direction
  FROM public.lead_messages
  WHERE clinic_id = p_clinic_id
  ORDER BY lead_id, created_at DESC;
$$;
