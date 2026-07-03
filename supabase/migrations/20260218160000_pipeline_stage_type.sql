-- =============================================
-- PIPELINE STAGE TYPE + CUSTOMIZATION
-- =============================================

-- 1. Adicionar coluna stage_type
ALTER TABLE public.pipeline_stages
  ADD COLUMN IF NOT EXISTS stage_type text NOT NULL DEFAULT 'normal';

-- 2. Atualizar stages existentes com os tipos corretos
UPDATE public.pipeline_stages SET stage_type = 'initial'   WHERE name = 'Novo Lead';
UPDATE public.pipeline_stages SET stage_type = 'converted'  WHERE name = 'Convertido';
UPDATE public.pipeline_stages SET stage_type = 'lost'       WHERE name = 'Perdido';

-- 3. Índices parciais únicos para garantir apenas 1 initial/converted/lost por clínica
CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_initial
  ON public.pipeline_stages(clinic_id) WHERE stage_type = 'initial';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_converted
  ON public.pipeline_stages(clinic_id) WHERE stage_type = 'converted';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pipeline_stage_lost
  ON public.pipeline_stages(clinic_id) WHERE stage_type = 'lost';

-- 4. Atualizar função seed para incluir stage_type
CREATE OR REPLACE FUNCTION public.seed_default_pipeline_stages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.pipeline_stages (clinic_id, name, color, position, is_default, stage_type) VALUES
    (NEW.id, 'Novo Lead',           '#93c5fd', 0, true, 'initial'),
    (NEW.id, 'Em Contato',          '#3b82f6', 1, true, 'normal'),
    (NEW.id, 'Aguardando Retorno',  '#fbbf24', 2, true, 'normal'),
    (NEW.id, 'Agendado',            '#86efac', 3, true, 'normal'),
    (NEW.id, 'Convertido',          '#22c55e', 4, true, 'converted'),
    (NEW.id, 'Perdido',             '#ef4444', 5, true, 'lost');
  RETURN NEW;
END;
$$;

-- 5. RPC para renomear stage (atualiza leads atomicamente)
CREATE OR REPLACE FUNCTION public.rename_pipeline_stage(
  p_stage_id uuid,
  p_new_name text,
  p_new_color text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_old_name text;
  v_clinic_id uuid;
BEGIN
  SELECT name, clinic_id INTO v_old_name, v_clinic_id
    FROM pipeline_stages WHERE id = p_stage_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stage not found';
  END IF;

  -- Atualizar a stage
  UPDATE pipeline_stages
    SET name = p_new_name, color = p_new_color
    WHERE id = p_stage_id;

  -- Atualizar todos os leads com o nome antigo
  IF v_old_name <> p_new_name THEN
    UPDATE leads
      SET stage = p_new_name
      WHERE clinic_id = v_clinic_id AND stage = v_old_name;
  END IF;
END;
$$;
