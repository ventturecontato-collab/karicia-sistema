-- =============================================================
-- MULTI PIPELINES — cada clinica pode ter multiplos pipelines
-- =============================================================

-- 1. Criar tabela pipelines
CREATE TABLE IF NOT EXISTS public.pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  color text DEFAULT '#3b82f6',
  position integer DEFAULT 0,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(clinic_id, name)
);

CREATE INDEX IF NOT EXISTS idx_pipelines_clinic ON public.pipelines(clinic_id);

-- RLS
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pipelines_clinic_scope_select" ON public.pipelines FOR SELECT
  USING (clinic_id IN (
    SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid()
    UNION
    SELECT active_clinic_id FROM public.profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "pipelines_clinic_scope_insert" ON public.pipelines FOR INSERT
  WITH CHECK (clinic_id IN (
    SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid()
    UNION
    SELECT active_clinic_id FROM public.profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "pipelines_clinic_scope_update" ON public.pipelines FOR UPDATE
  USING (clinic_id IN (
    SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid()
    UNION
    SELECT active_clinic_id FROM public.profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "pipelines_clinic_scope_delete" ON public.pipelines FOR DELETE
  USING (clinic_id IN (
    SELECT clinic_id FROM public.profiles WHERE user_id = auth.uid()
    UNION
    SELECT active_clinic_id FROM public.profiles WHERE user_id = auth.uid()
  ));

CREATE TRIGGER set_updated_at_pipelines
  BEFORE UPDATE ON public.pipelines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================
-- 2. Adicionar pipeline_id em pipeline_stages e leads
-- =============================================================
ALTER TABLE public.pipeline_stages
  ADD COLUMN IF NOT EXISTS pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE CASCADE;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE SET NULL;

-- =============================================================
-- 3. Migrar dados: criar 1 pipeline "Padrao" por clinica existente
-- (lemos direto de public.clinics para cobrir clinicas sem stages ainda)
-- =============================================================
INSERT INTO public.pipelines (clinic_id, name, description, color, is_default, position)
SELECT c.id, 'Padrao', 'Pipeline padrao', '#3b82f6', true, 0
FROM public.clinics c
WHERE c.id NOT IN (SELECT clinic_id FROM public.pipelines WHERE is_default = true)
ON CONFLICT (clinic_id, name) DO NOTHING;

-- Associar stages existentes ao pipeline default da clinica
UPDATE public.pipeline_stages ps
SET pipeline_id = p.id
FROM public.pipelines p
WHERE p.clinic_id = ps.clinic_id
  AND p.is_default = true
  AND ps.pipeline_id IS NULL;

-- Semear stages default nos pipelines default que nao tem nenhuma stage ainda
-- (cobre clinicas legadas sem stages antes do trigger original)
INSERT INTO public.pipeline_stages (clinic_id, pipeline_id, name, color, position, is_default, stage_type)
SELECT p.clinic_id, p.id, s.name, s.color, s.position, true, s.stage_type
FROM public.pipelines p
CROSS JOIN (VALUES
  ('Novo Lead',           '#93c5fd', 0, 'initial'),
  ('Em Contato',          '#3b82f6', 1, 'normal'),
  ('Aguardando Retorno',  '#fbbf24', 2, 'normal'),
  ('Agendado',            '#86efac', 3, 'normal'),
  ('Convertido',          '#22c55e', 4, 'converted'),
  ('Perdido',             '#ef4444', 5, 'lost')
) AS s(name, color, position, stage_type)
WHERE p.is_default = true
  AND NOT EXISTS (
    SELECT 1 FROM public.pipeline_stages ps WHERE ps.pipeline_id = p.id
  );

-- Associar leads existentes ao pipeline default da clinica
UPDATE public.leads l
SET pipeline_id = p.id
FROM public.pipelines p
WHERE p.clinic_id = l.clinic_id
  AND p.is_default = true
  AND l.pipeline_id IS NULL;

-- Tornar pipeline_id NOT NULL em pipeline_stages apos migracao
ALTER TABLE public.pipeline_stages ALTER COLUMN pipeline_id SET NOT NULL;

-- =============================================================
-- 4. Ajustar unique constraints (por pipeline, nao por clinica)
-- =============================================================
DROP INDEX IF EXISTS uq_pipeline_stage_initial;
DROP INDEX IF EXISTS uq_pipeline_stage_converted;
DROP INDEX IF EXISTS uq_pipeline_stage_lost;

CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_initial_per_pipeline
  ON public.pipeline_stages(pipeline_id) WHERE stage_type = 'initial';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_converted_per_pipeline
  ON public.pipeline_stages(pipeline_id) WHERE stage_type = 'converted';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_lost_per_pipeline
  ON public.pipeline_stages(pipeline_id) WHERE stage_type = 'lost';

-- =============================================================
-- 5. Atualizar trigger seed_default_pipeline_stages
-- (cria pipeline default + stages quando uma nova clinica e criada)
-- =============================================================
CREATE OR REPLACE FUNCTION public.seed_default_pipeline_stages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_pipeline_id uuid;
BEGIN
  -- Cria pipeline default para a nova clinica
  INSERT INTO public.pipelines (clinic_id, name, description, color, is_default, position)
  VALUES (NEW.id, 'Padrao', 'Pipeline padrao', '#3b82f6', true, 0)
  RETURNING id INTO v_pipeline_id;

  -- Cria as stages associadas ao pipeline default
  INSERT INTO public.pipeline_stages (clinic_id, pipeline_id, name, color, position, is_default, stage_type) VALUES
    (NEW.id, v_pipeline_id, 'Novo Lead',           '#93c5fd', 0, true, 'initial'),
    (NEW.id, v_pipeline_id, 'Em Contato',          '#3b82f6', 1, true, 'normal'),
    (NEW.id, v_pipeline_id, 'Aguardando Retorno',  '#fbbf24', 2, true, 'normal'),
    (NEW.id, v_pipeline_id, 'Agendado',            '#86efac', 3, true, 'normal'),
    (NEW.id, v_pipeline_id, 'Convertido',          '#22c55e', 4, true, 'converted'),
    (NEW.id, v_pipeline_id, 'Perdido',             '#ef4444', 5, true, 'lost');
  RETURN NEW;
END;
$$;

-- =============================================================
-- 6. Atualizar RPCs pra aceitar pipeline_id opcional
-- =============================================================

-- get_stage_counts: quando pipeline_id e NULL, retorna de todos pipelines;
-- quando informado, filtra por aquele pipeline
DROP FUNCTION IF EXISTS public.get_stage_counts(uuid);
CREATE OR REPLACE FUNCTION public.get_stage_counts(
  p_clinic_id uuid,
  p_pipeline_id uuid DEFAULT NULL
)
RETURNS TABLE(stage text, lead_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT stage, count(*)
  FROM leads
  WHERE clinic_id = p_clinic_id
    AND (p_pipeline_id IS NULL OR pipeline_id = p_pipeline_id)
  GROUP BY stage;
$$;

DROP FUNCTION IF EXISTS public.get_lead_metrics(uuid);
CREATE OR REPLACE FUNCTION public.get_lead_metrics(
  p_clinic_id uuid,
  p_pipeline_id uuid DEFAULT NULL
)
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
    FROM leads l
    WHERE l.clinic_id = p_clinic_id
      AND (p_pipeline_id IS NULL OR l.pipeline_id = p_pipeline_id)
  )
  SELECT
    total,
    converted,
    CASE WHEN total > 0 THEN round(converted * 100.0 / total)::integer ELSE 0 END,
    pv,
    round(ad)::integer
  FROM stats;
$$;

-- =============================================================
-- 7. Indexes para performance
-- =============================================================
CREATE INDEX IF NOT EXISTS idx_leads_pipeline
  ON public.leads(pipeline_id) WHERE pipeline_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pipeline_stages_pipeline
  ON public.pipeline_stages(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_leads_clinic_pipeline_stage
  ON public.leads(clinic_id, pipeline_id, stage, last_interaction_at DESC);
