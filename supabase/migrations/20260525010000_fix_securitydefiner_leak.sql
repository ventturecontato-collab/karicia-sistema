-- =============================================================================
-- MIGRATION: Fechar vazamento cross-tenant via funções SECURITY DEFINER sem guard
-- =============================================================================
-- INCIDENTE (confirmado e reproduzido): chamando o RPC get_leads_last_messages
-- SÓ com a anon key (sem login), passando o clinic_id de outra clínica, o banco
-- retornava as últimas mensagens dos leads daquela clínica — vazamento total
-- cross-tenant. Causa: funções SECURITY DEFINER rodam como dono e IGNORAM o RLS;
-- estas não validavam se o chamador é membro da clínica. A migration P0.1
-- (20260523000000) cobriu 4 RPCs, mas estas passaram.
--
-- Correção:
--  P0.1-bis — guard is_member_of_clinic() + search_path nas 2 RPCs de leitura,
--             e REVOKE de anon (o frontend chama autenticado com o próprio
--             clinic_id, do qual o usuário é membro → continua funcionando).
--  P0.2-bis — REVOKE EXECUTE das funções de SEED (escrita) de anon/authenticated
--             (só rodam internamente via trigger/service_role).
--  P0.3-bis — REVOKE EXECUTE das funções de TRIGGER de anon/authenticated
--             (defesa em profundidade; triggers disparam independente de grant).
--  P0.4     — bucket Storage 'conversation-media' (órfão, 27 arquivos) → privado.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. get_leads_last_messages — sql→plpgsql + guard + search_path
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_leads_last_messages(p_clinic_id uuid)
RETURNS TABLE(lead_id uuid, last_message_content text, last_message_direction text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT DISTINCT ON (lm.lead_id)
    lm.lead_id,
    LEFT(lm.content, 80) AS last_message_content,
    lm.direction AS last_message_direction
  FROM public.lead_messages lm
  WHERE lm.clinic_id = p_clinic_id
  ORDER BY lm.lead_id, lm.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_leads_last_messages(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_leads_last_messages(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. get_response_time_metrics — sql→plpgsql + guard (search_path já existia)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_response_time_metrics(p_clinic_id uuid)
RETURNS TABLE(avg_first_response_seconds integer, avg_response_seconds integer, avg_conversion_seconds bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH first_inbound AS (
    SELECT lm.lead_id, MIN(lm.created_at) AS first_in
    FROM public.lead_messages lm
    WHERE lm.clinic_id = p_clinic_id AND lm.direction = 'inbound'
    GROUP BY lm.lead_id
  ),
  first_outbound_after AS (
    SELECT fi.lead_id,
           fi.first_in,
           (SELECT MIN(m.created_at)
              FROM public.lead_messages m
             WHERE m.lead_id = fi.lead_id
               AND m.direction = 'outbound'
               AND m.created_at > fi.first_in) AS first_out
    FROM first_inbound fi
  ),
  paired AS (
    SELECT lm.lead_id,
           lm.direction,
           lm.created_at,
           LEAD(lm.created_at) OVER (PARTITION BY lm.lead_id ORDER BY lm.created_at) AS next_at,
           LEAD(lm.direction)  OVER (PARTITION BY lm.lead_id ORDER BY lm.created_at) AS next_dir
    FROM public.lead_messages lm
    WHERE lm.clinic_id = p_clinic_id
  ),
  response_gaps AS (
    SELECT EXTRACT(EPOCH FROM (p.next_at - p.created_at))::integer AS gap_sec
    FROM paired p
    WHERE p.direction = 'inbound' AND p.next_dir = 'outbound'
  ),
  conv AS (
    SELECT EXTRACT(EPOCH FROM (t.created_at - l.created_at))::bigint AS sec
    FROM public.leads l
    JOIN public.lead_timeline t
      ON t.lead_id = l.id AND t.event_type = 'converted'
    WHERE l.clinic_id = p_clinic_id
  )
  SELECT
    (SELECT round(avg(EXTRACT(EPOCH FROM (foa.first_out - foa.first_in))))::integer
       FROM first_outbound_after foa
      WHERE foa.first_out IS NOT NULL) AS avg_first_response_seconds,
    (SELECT round(avg(rg.gap_sec))::integer FROM response_gaps rg) AS avg_response_seconds,
    (SELECT round(avg(c.sec))::bigint FROM conv c) AS avg_conversion_seconds;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_response_time_metrics(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_response_time_metrics(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Funções de SEED (escrita) — só uso interno via trigger/service_role
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.seed_default_categories(uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.seed_dental_procedures(uuid) FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Funções de TRIGGER — não devem ser chamáveis pela API pública
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._audit_clinics_trigger() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._audit_subscriptions_trigger() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._audit_user_roles_trigger() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.seed_default_pipeline_stages() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.seed_notification_templates() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_lead_default_pipeline() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trigger_seed_default_categories() FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Bucket Storage órfão 'conversation-media' → privado
-- ---------------------------------------------------------------------------
UPDATE storage.buckets SET public = false WHERE id = 'conversation-media';

-- =============================================================================
-- Verificação:
-- - anon chamando rpc/get_leads_last_messages(<clinica alheia>) → 42501 (era 1000 linhas)
-- - usuário logado abrindo o CRM da própria clínica → OK (é membro)
-- - criação de clínica (admin) → seed roda via trigger normalmente
-- - GET público em conversation-media/<path> → 400/403
-- =============================================================================
