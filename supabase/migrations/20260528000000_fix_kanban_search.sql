-- =============================================================================
-- MIGRATION: Corrige busca do Kanban (CRM) — telefone com máscara e acento
-- =============================================================================
-- Sintoma reproduzido ao vivo na clínica com 4239 leads:
--   busca "(11) 96309-3375" → 0 resultados (lead existe com phone 5511963093375)
--   busca "Chef Victor Sa"  → 0 resultados (nome é "Chef Victor Sá")
--
-- Causa: a versão atual do RPC (introduzida na migration de segurança
-- 20260523000000) faz `ILIKE '%' || p_search || '%'` direto em name/phone/email.
-- O banco grava phone só com dígitos (5511...), mas o input do Kanban vai cru,
-- com máscara. ILIKE também não é insensível a acento.
--
-- Fix:
--  • Habilita extensão `unaccent` (Supabase tem disponível, faltava instalar).
--  • Recria search_leads_with_messages preservando assinatura/retorno e o guard
--    is_member_of_clinic (segurança P0.1 mantida).
--  • Normaliza ANTES de comparar:
--      - nome/email/conteúdo: unaccent(lower(...))
--      - telefone: regexp_replace(phone, '\D', '', 'g') vs digits do termo
--        (só ativa o branch se o termo tem >= 3 dígitos, p/ não casar telefones
--         aleatórios numa busca de texto curto).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION public.search_leads_with_messages(
  p_clinic_id uuid,
  p_search text
)
RETURNS TABLE(lead_id uuid, matched_snippet text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_search_norm   text;
  v_search_digits text;
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  v_search_norm   := lower(trim(coalesce(p_search, '')));
  v_search_digits := regexp_replace(coalesce(p_search, ''), '\D', '', 'g');

  -- termo vazio → nada a retornar
  IF v_search_norm = '' AND v_search_digits = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT DISTINCT ON (id) id AS lead_id, snippet AS matched_snippet FROM (
    -- Leads: match em nome (acento-insensitive), email, ou telefone (só dígitos)
    SELECT
      l.id,
      NULL::text AS snippet,
      0 AS priority
    FROM public.leads l
    WHERE l.clinic_id = p_clinic_id
      AND (
        (v_search_norm <> '' AND l.name IS NOT NULL
          AND unaccent(lower(l.name)) LIKE '%' || unaccent(v_search_norm) || '%')
        OR
        (v_search_norm <> '' AND l.email IS NOT NULL
          AND lower(l.email) LIKE '%' || v_search_norm || '%')
        OR
        (length(v_search_digits) >= 3 AND l.phone IS NOT NULL
          AND regexp_replace(l.phone, '\D', '', 'g') LIKE '%' || v_search_digits || '%')
      )

    UNION ALL

    -- Mensagens: match em conteúdo (acento-insensitive); snippet com contexto
    SELECT
      m.lead_id AS id,
      CASE
        WHEN length(m.content) <= 80 THEN m.content
        ELSE substring(
          m.content
          FROM greatest(
            1,
            position(unaccent(v_search_norm) IN unaccent(lower(m.content))) - 30
          )
          FOR 80
        )
      END AS snippet,
      1 AS priority
    FROM public.lead_messages m
    WHERE m.clinic_id = p_clinic_id
      AND v_search_norm <> ''
      AND unaccent(lower(m.content)) LIKE '%' || unaccent(v_search_norm) || '%'

    ORDER BY priority DESC
  ) matched
  ORDER BY id, snippet NULLS LAST;
END;
$$;

-- Grants mantidos: a P0.1 já garantiu execução apenas por authenticated (via
-- guard + PUBLIC inicial). Não mexer aqui pra não regredir.

-- =============================================================================
-- Verificação (lead real: "Chef Victor Sá", phone 5511963093375):
--   search('Chef Victor Sa')      → 1 (era 0)
--   search('Chef Victor Sá')      → 1 (segue funcionando)
--   search('(11) 96309-3375')     → 1 (era 0)
--   search('11 96309-3375')       → 1 (era 0)
--   search('5511963093375')       → 1 (segue funcionando)
--   search('Sá')                  → matches incluindo Chef Victor Sá
-- =============================================================================
