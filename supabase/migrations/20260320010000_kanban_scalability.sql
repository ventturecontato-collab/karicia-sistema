-- ============================================================
-- Migration: Kanban Scalability
-- Denormalização de last_message, RPCs server-side, indexes
-- ============================================================

-- 1. Denormalizar última mensagem na tabela leads
-- Elimina a necessidade da RPC get_leads_last_messages separada
ALTER TABLE leads ADD COLUMN IF NOT EXISTS last_message_content text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS last_message_direction text;

-- Trigger: atualiza last_message automaticamente a cada mensagem inserida
CREATE OR REPLACE FUNCTION public.update_lead_last_message()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE leads SET
    last_message_content = LEFT(NEW.content, 80),
    last_message_direction = NEW.direction,
    last_interaction_at = NEW.created_at
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lead_last_message ON lead_messages;
CREATE TRIGGER trg_lead_last_message
  AFTER INSERT ON lead_messages
  FOR EACH ROW EXECUTE FUNCTION public.update_lead_last_message();

-- Backfill: preencher leads existentes com última mensagem
UPDATE leads l SET
  last_message_content = sub.content,
  last_message_direction = sub.direction
FROM (
  SELECT DISTINCT ON (lead_id)
    lead_id,
    LEFT(content, 80) AS content,
    direction
  FROM lead_messages
  ORDER BY lead_id, created_at DESC
) sub
WHERE l.id = sub.lead_id;

-- ============================================================
-- 2. RPC: Contagem de leads por stage (para header das colunas)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_stage_counts(p_clinic_id uuid)
RETURNS TABLE(stage text, lead_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT stage, count(*)
  FROM leads
  WHERE clinic_id = p_clinic_id
  GROUP BY stage;
$$;

-- ============================================================
-- 3. RPC: Métricas do CRM (substitui cálculo client-side)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_lead_metrics(p_clinic_id uuid)
RETURNS TABLE(
  total bigint,
  converted bigint,
  conversion_rate integer,
  potential_value numeric,
  avg_days_to_convert integer
) LANGUAGE sql STABLE SECURITY DEFINER AS $$
  WITH si AS (
    SELECT name, stage_type
    FROM pipeline_stages
    WHERE clinic_id = p_clinic_id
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
    FROM leads l
    WHERE l.clinic_id = p_clinic_id
  )
  SELECT
    total,
    converted,
    CASE WHEN total > 0 THEN round(converted * 100.0 / total)::integer ELSE 0 END,
    pv,
    round(ad)::integer
  FROM stats;
$$;

-- ============================================================
-- 4. Index composto para queries do Kanban por stage
-- Substitui o index simples idx_leads_clinic_stage
-- ============================================================
DROP INDEX IF EXISTS idx_leads_clinic_stage;
CREATE INDEX IF NOT EXISTS idx_leads_clinic_stage_interaction
  ON leads(clinic_id, stage, last_interaction_at DESC, id DESC);

-- ============================================================
-- 5. Indexes trigram para busca textual performática
-- ============================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_leads_name_trgm ON leads USING gin(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_leads_phone_trgm ON leads USING gin(phone gin_trgm_ops);

-- ============================================================
-- 6. REPLICA IDENTITY FULL para Supabase Realtime
-- Permite receber old.stage em eventos UPDATE (essencial para
-- invalidação cirúrgica — saber de qual coluna o lead saiu)
-- ============================================================
ALTER TABLE leads REPLICA IDENTITY FULL;
