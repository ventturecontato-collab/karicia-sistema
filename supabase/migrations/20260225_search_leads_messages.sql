-- Função para buscar leads por nome/telefone/email OU conteúdo de mensagens
CREATE OR REPLACE FUNCTION public.search_leads_with_messages(
  p_clinic_id uuid,
  p_search text
)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT DISTINCT id FROM (
    -- Match on lead fields
    SELECT id FROM public.leads
    WHERE clinic_id = p_clinic_id
      AND (
        name ILIKE '%' || p_search || '%'
        OR phone ILIKE '%' || p_search || '%'
        OR email ILIKE '%' || p_search || '%'
      )
    UNION
    -- Match on message content
    SELECT lead_id AS id FROM public.lead_messages
    WHERE clinic_id = p_clinic_id
      AND content ILIKE '%' || p_search || '%'
  ) matched;
$$;
