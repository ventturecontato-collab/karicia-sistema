-- ============================================================
-- Migration: RPC para dados agregados dos relatórios do CRM
-- Calcula origens, motivos de perda e evolução mensal server-side
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_report_data(p_clinic_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'sources', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(source, 'Outro'), 'value', cnt)), '[]'::jsonb)
      FROM (
        SELECT source, count(*) as cnt
        FROM leads
        WHERE clinic_id = p_clinic_id
        GROUP BY source
        ORDER BY cnt DESC
      ) t
    ),
    'loss_reasons', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', coalesce(loss_reason, 'Não informado'), 'value', cnt)), '[]'::jsonb)
      FROM (
        SELECT loss_reason, count(*) as cnt
        FROM leads
        WHERE clinic_id = p_clinic_id
          AND stage = (SELECT name FROM pipeline_stages WHERE clinic_id = p_clinic_id AND stage_type = 'lost' LIMIT 1)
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
            WHERE stage = (SELECT name FROM pipeline_stages WHERE clinic_id = p_clinic_id AND stage_type = 'converted' LIMIT 1)
          ) as convertidos
        FROM leads
        WHERE clinic_id = p_clinic_id
          AND created_at >= date_trunc('month', now()) - interval '5 months'
        GROUP BY date_trunc('month', created_at)
      ) t
    )
  ) INTO result;
  RETURN result;
END;
$$;
