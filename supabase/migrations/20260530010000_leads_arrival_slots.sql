-- =============================================================================
-- MIGRATION: get_leads_arrival_slots — mapa de calor de CHEGADA de leads
-- =============================================================================
-- Substitui (no dashboard) o heatmap de agendamentos pelo de "quando os leads
-- chegaram": dia da semana × hora da PRIMEIRA mensagem inbound de cada lead.
-- Hora convertida para America/Sao_Paulo (a hora local que faz sentido pro
-- usuário, não UTC). Mesmo padrão de "primeira inbound" do get_response_time_metrics.
--
-- get_busiest_slots (appointments) continua no banco, mas deixa de ser usado
-- no dashboard (fica inerte, sem DROP).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_leads_arrival_slots(
  p_clinic_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
RETURNS TABLE(dow int, hour int, count bigint)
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
    SELECT lm.lead_id, MIN(lm.created_at) AS arrived_at
    FROM public.lead_messages lm
    WHERE lm.clinic_id = p_clinic_id
      AND lm.direction = 'inbound'
    GROUP BY lm.lead_id
  )
  SELECT
    EXTRACT(DOW  FROM (fi.arrived_at AT TIME ZONE 'America/Sao_Paulo'))::int AS dow,
    EXTRACT(HOUR FROM (fi.arrived_at AT TIME ZONE 'America/Sao_Paulo'))::int AS hour,
    count(*)::bigint
  FROM first_inbound fi
  WHERE fi.arrived_at >= p_start
    AND fi.arrived_at <= p_end
  GROUP BY 1, 2;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_leads_arrival_slots(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leads_arrival_slots(uuid, timestamptz, timestamptz) TO authenticated;

-- =============================================================================
-- Verificação:
-- - anon → 42501 (guard) / sem EXECUTE
-- - authenticated da clínica → dow/hour/count da 1ª mensagem inbound por lead
-- =============================================================================
