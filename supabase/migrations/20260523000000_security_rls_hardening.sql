-- =============================================================================
-- MIGRATION: Security hardening — RLS / RPC / privilege escalation
-- =============================================================================
-- Corrige achados criticos da auditoria de seguranca:
--
-- P0.1 — RPCs SECURITY DEFINER aceitavam p_clinic_id sem validar se o usuario
--        pertence a clinica → vazamento cross-tenant total. Adiciona guard
--        is_member_of_clinic() no inicio de cada RPC + SET search_path.
-- P0.2 — Policy "Gestao can manage roles" permitia auto-promocao a
--        platform_admin/admin_corporativo. Restringe a roles nao-privilegiados.
-- P1.1 — log_error tinha GRANT TO anon → DoS por spam anonimo. Remove anon.
-- M4   — user_clinic_assignments com FOR ALL sem validar clinic alvo.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper: o usuario atual e membro da clinica X?
-- (get_user_clinic_ids ja existe e e SECURITY DEFINER + search_path seguro)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_member_of_clinic(p_clinic_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_platform_admin()
    OR p_clinic_id = ANY(public.get_user_clinic_ids(auth.uid()));
$$;
GRANT EXECUTE ON FUNCTION public.is_member_of_clinic(uuid) TO authenticated;

-- ===========================================================================
-- P0.1 — Trancar RPCs cross-tenant
-- ===========================================================================

-- 1. search_leads_with_messages — converte sql→plpgsql + guard + search_path
DROP FUNCTION IF EXISTS public.search_leads_with_messages(uuid, text);
CREATE OR REPLACE FUNCTION public.search_leads_with_messages(
  p_clinic_id uuid,
  p_search text
)
RETURNS TABLE(lead_id uuid, matched_snippet text)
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
  SELECT DISTINCT ON (id) id AS lead_id, snippet AS matched_snippet FROM (
    SELECT id, NULL::text AS snippet, 0 AS priority
    FROM public.leads
    WHERE clinic_id = p_clinic_id
      AND (
        name ILIKE '%' || p_search || '%'
        OR phone ILIKE '%' || p_search || '%'
        OR email ILIKE '%' || p_search || '%'
      )
    UNION ALL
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
END;
$$;

-- 2. get_stage_counts — guard + search_path.
-- ATENCAO: existe overload de 2 args (p_clinic_id, p_pipeline_id) criado pelo
-- multi_pipelines — esse e o que o frontend USA. Dropamos a versao de 1 arg
-- (redundante, causa ambiguidade) e recriamos a de 2 args com guard.
DROP FUNCTION IF EXISTS public.get_stage_counts(uuid);
CREATE OR REPLACE FUNCTION public.get_stage_counts(p_clinic_id uuid, p_pipeline_id uuid DEFAULT NULL)
RETURNS TABLE(stage text, lead_count bigint)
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
  SELECT l.stage, count(*)
  FROM public.leads l
  WHERE l.clinic_id = p_clinic_id
    AND (p_pipeline_id IS NULL OR l.pipeline_id = p_pipeline_id)
  GROUP BY l.stage;
END;
$$;

-- 3. get_lead_metrics — guard + search_path (idem: overload de 2 args)
DROP FUNCTION IF EXISTS public.get_lead_metrics(uuid);
CREATE OR REPLACE FUNCTION public.get_lead_metrics(p_clinic_id uuid, p_pipeline_id uuid DEFAULT NULL)
RETURNS TABLE(
  total bigint,
  converted bigint,
  conversion_rate integer,
  potential_value numeric,
  avg_days_to_convert integer
)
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
  WITH si AS (
    SELECT name, stage_type
    FROM public.pipeline_stages
    WHERE clinic_id = p_clinic_id
      AND (p_pipeline_id IS NULL OR pipeline_id = p_pipeline_id)
  ),
  stats AS (
    SELECT
      count(*) AS total,
      count(*) FILTER (
        WHERE l.stage IN (SELECT name FROM si WHERE stage_type = 'converted')
      ) AS converted,
      coalesce(sum(l.estimated_value) FILTER (
        WHERE l.stage NOT IN (SELECT name FROM si WHERE stage_type IN ('converted', 'lost'))
      ), 0) AS pv,
      coalesce(avg(EXTRACT(DAY FROM l.updated_at - l.created_at)) FILTER (
        WHERE l.stage IN (SELECT name FROM si WHERE stage_type = 'converted')
      ), 0) AS ad
    FROM public.leads l
    WHERE l.clinic_id = p_clinic_id
      AND (p_pipeline_id IS NULL OR l.pipeline_id = p_pipeline_id)
  )
  SELECT
    s.total,
    s.converted,
    CASE WHEN s.total > 0 THEN round(s.converted * 100.0 / s.total)::integer ELSE 0 END,
    s.pv,
    round(s.ad)::integer
  FROM stats s;
END;
$$;

-- 4. get_report_data — ja e plpgsql, so adiciona guard + search_path
CREATE OR REPLACE FUNCTION public.get_report_data(p_clinic_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.is_member_of_clinic(p_clinic_id) THEN
    RAISE EXCEPTION 'forbidden: clinic access denied' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'sources', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(source, 'Outro'), 'value', cnt)), '[]'::jsonb)
      FROM (
        SELECT source, count(*) as cnt
        FROM public.leads
        WHERE clinic_id = p_clinic_id
        GROUP BY source
        ORDER BY cnt DESC
      ) t
    ),
    'loss_reasons', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(loss_reason, 'Não informado'), 'value', cnt)), '[]'::jsonb)
      FROM (
        SELECT loss_reason, count(*) as cnt
        FROM public.leads
        WHERE clinic_id = p_clinic_id
          AND stage = (SELECT name FROM public.pipeline_stages WHERE clinic_id = p_clinic_id AND stage_type = 'lost' LIMIT 1)
        GROUP BY loss_reason
        ORDER BY cnt DESC
      ) t
    ),
    'monthly', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'month', to_char(month, 'Mon'),
        'novos', novos,
        'convertidos', convertidos
      ) ORDER BY month), '[]'::jsonb)
      FROM (
        SELECT
          date_trunc('month', created_at) as month,
          count(*) as novos,
          count(*) FILTER (
            WHERE stage = (SELECT name FROM public.pipeline_stages WHERE clinic_id = p_clinic_id AND stage_type = 'converted' LIMIT 1)
          ) as convertidos
        FROM public.leads
        WHERE clinic_id = p_clinic_id
          AND created_at >= date_trunc('month', now()) - interval '5 months'
        GROUP BY date_trunc('month', created_at)
      ) t
    )
  ) INTO result;
  RETURN result;
END;
$$;

-- ===========================================================================
-- P0.2 — Trancar auto-promocao de roles privilegiados
-- ===========================================================================
DROP POLICY IF EXISTS "Gestao can manage roles" ON public.user_roles;

-- Gestao so gerencia roles operacionais — NUNCA platform_admin/admin_corporativo/
-- diretor (esses sao atribuidos so por platform_admin via painel/SQL manual).
-- Cobre o vetor: gestao se auto-inserir como platform_admin e ver tudo.
CREATE POLICY "gestao_manage_safe_roles" ON public.user_roles
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'gestao'::public.app_role)
    AND role NOT IN (
      'platform_admin'::public.app_role,
      'admin_corporativo'::public.app_role,
      'diretor'::public.app_role
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'gestao'::public.app_role)
    AND role NOT IN (
      'platform_admin'::public.app_role,
      'admin_corporativo'::public.app_role,
      'diretor'::public.app_role
    )
  );

-- ===========================================================================
-- P1.1 — log_error nao deve ser chamavel por anonimo (DoS)
-- ===========================================================================
REVOKE EXECUTE ON FUNCTION public.log_error(text, text, text, jsonb, text, text) FROM anon;

-- =============================================================================
-- Notas de verificacao:
-- - User comum da clinica A chamando get_stage_counts('<clinica-B>') → erro 42501
-- - Gestao tentando INSERT user_roles (..., 'platform_admin') → bloqueado pelo RLS
-- - Anon chamando rpc('log_error') → permission denied
-- =============================================================================
