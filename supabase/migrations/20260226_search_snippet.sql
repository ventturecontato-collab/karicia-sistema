-- Drop old function (return type changed from SETOF uuid to TABLE)
DROP FUNCTION IF EXISTS public.search_leads_with_messages(uuid, text);

-- Atualizar função de busca para retornar snippet da mensagem que deu match
CREATE OR REPLACE FUNCTION public.search_leads_with_messages(
  p_clinic_id uuid,
  p_search text
)
RETURNS TABLE(lead_id uuid, matched_snippet text)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT DISTINCT ON (id) id AS lead_id, snippet AS matched_snippet FROM (
    -- Match on lead fields (no snippet)
    SELECT id, NULL::text AS snippet, 0 AS priority
    FROM public.leads
    WHERE clinic_id = p_clinic_id
      AND (
        name ILIKE '%' || p_search || '%'
        OR phone ILIKE '%' || p_search || '%'
        OR email ILIKE '%' || p_search || '%'
      )
    UNION ALL
    -- Match on message content (with snippet)
    SELECT
      lead_id AS id,
      CASE
        WHEN length(content) <= 80 THEN content
        ELSE substring(content FROM greatest(1, position(lower(p_search) IN lower(content)) - 30) FOR 80)
      END AS snippet,
      1 AS priority
    FROM public.lead_messages
    WHERE clinic_id = p_clinic_id
      AND content ILIKE '%' || p_search || '%'
    ORDER BY priority DESC
  ) matched
  ORDER BY id, snippet NULLS LAST;
$$;
