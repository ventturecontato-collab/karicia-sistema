-- Métricas de tempo de resposta e conversão
-- Para dashboard do CRM: tempo até 1ª resposta do SDR, tempo médio de resposta
-- em conversas gerais, e tempo médio de conversão (criação -> convertido).

CREATE INDEX IF NOT EXISTS idx_lead_messages_lead_created
  ON public.lead_messages(lead_id, created_at);

CREATE OR REPLACE FUNCTION public.get_response_time_metrics(p_clinic_id uuid)
RETURNS TABLE(
  avg_first_response_seconds integer,
  avg_response_seconds integer,
  avg_conversion_seconds bigint
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH first_inbound AS (
    SELECT lead_id, MIN(created_at) AS first_in
    FROM public.lead_messages
    WHERE clinic_id = p_clinic_id AND direction = 'inbound'
    GROUP BY lead_id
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
    SELECT lead_id,
           direction,
           created_at,
           LEAD(created_at) OVER (PARTITION BY lead_id ORDER BY created_at) AS next_at,
           LEAD(direction)  OVER (PARTITION BY lead_id ORDER BY created_at) AS next_dir
    FROM public.lead_messages
    WHERE clinic_id = p_clinic_id
  ),
  response_gaps AS (
    SELECT EXTRACT(EPOCH FROM (next_at - created_at))::integer AS gap_sec
    FROM paired
    WHERE direction = 'inbound' AND next_dir = 'outbound'
  ),
  conv AS (
    SELECT EXTRACT(EPOCH FROM (t.created_at - l.created_at))::bigint AS sec
    FROM public.leads l
    JOIN public.lead_timeline t
      ON t.lead_id = l.id AND t.event_type = 'converted'
    WHERE l.clinic_id = p_clinic_id
  )
  SELECT
    (SELECT round(avg(EXTRACT(EPOCH FROM (first_out - first_in))))::integer
       FROM first_outbound_after
      WHERE first_out IS NOT NULL) AS avg_first_response_seconds,
    (SELECT round(avg(gap_sec))::integer FROM response_gaps) AS avg_response_seconds,
    (SELECT round(avg(sec))::bigint FROM conv) AS avg_conversion_seconds;
$$;

GRANT EXECUTE ON FUNCTION public.get_response_time_metrics(uuid) TO authenticated;
