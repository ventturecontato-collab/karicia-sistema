-- =============================================================
-- FIXES sobre a feature multi-pipelines (20260410010000)
-- =============================================================

-- B1. rename_pipeline_stage: filtrar leads pelo pipeline da stage
-- Antes da multi-pipeline, renomear "Convertido" em uma clinica renomeava
-- todos os leads com stage "Convertido" da clinica. Agora que duas pipelines
-- da mesma clinica podem ter "Convertido", precisamos limitar ao pipeline_id
-- da propria stage.
--
-- Mantemos a assinatura existente (p_new_color TEXT DEFAULT NULL) e a auth
-- check do security_hardening (20260221120000), apenas adicionando filtro
-- por pipeline_id no UPDATE de leads.
CREATE OR REPLACE FUNCTION public.rename_pipeline_stage(
  p_stage_id uuid,
  p_new_name text,
  p_new_color text DEFAULT NULL
)
RETURNS void AS $$
DECLARE
  v_old_name text;
  v_clinic_id uuid;
  v_pipeline_id uuid;
BEGIN
  SELECT name, clinic_id, pipeline_id
    INTO v_old_name, v_clinic_id, v_pipeline_id
    FROM pipeline_stages WHERE id = p_stage_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stage not found';
  END IF;

  IF v_clinic_id <> public.get_user_clinic_id(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: stage does not belong to your clinic';
  END IF;

  UPDATE pipeline_stages
  SET name = p_new_name,
      color = COALESCE(p_new_color, color)
  WHERE id = p_stage_id;

  UPDATE leads
  SET stage = p_new_name
  WHERE clinic_id = v_clinic_id
    AND pipeline_id = v_pipeline_id
    AND stage = v_old_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- =============================================================
-- H1. RPC atomico para criar pipeline com stages default
-- =============================================================
CREATE OR REPLACE FUNCTION public.create_pipeline_with_default_stages(
  p_clinic_id uuid,
  p_name text,
  p_description text DEFAULT NULL,
  p_color text DEFAULT '#3b82f6'
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_pipeline_id uuid;
  v_next_position integer;
BEGIN
  -- Authorization: caller precisa ter acesso a clinica
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid()
      AND (clinic_id = p_clinic_id OR active_clinic_id = p_clinic_id)
  ) THEN
    RAISE EXCEPTION 'Sem permissao para criar pipeline nesta clinica';
  END IF;

  SELECT COALESCE(MAX(position), -1) + 1
    INTO v_next_position
    FROM pipelines
    WHERE clinic_id = p_clinic_id;

  INSERT INTO public.pipelines (clinic_id, name, description, color, position, is_default)
  VALUES (p_clinic_id, trim(p_name), NULLIF(trim(COALESCE(p_description, '')), ''), p_color, v_next_position, false)
  RETURNING id INTO v_pipeline_id;

  INSERT INTO public.pipeline_stages (clinic_id, pipeline_id, name, color, position, is_default, stage_type) VALUES
    (p_clinic_id, v_pipeline_id, 'Novo Lead',           '#93c5fd', 0, true, 'initial'),
    (p_clinic_id, v_pipeline_id, 'Em Contato',          '#3b82f6', 1, true, 'normal'),
    (p_clinic_id, v_pipeline_id, 'Agendado',            '#86efac', 2, true, 'normal'),
    (p_clinic_id, v_pipeline_id, 'Convertido',          '#22c55e', 3, true, 'converted'),
    (p_clinic_id, v_pipeline_id, 'Perdido',             '#ef4444', 4, true, 'lost');

  RETURN v_pipeline_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_pipeline_with_default_stages(uuid, text, text, text) TO authenticated;
