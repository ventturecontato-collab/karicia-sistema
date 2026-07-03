-- =============================================================
-- Fix: leads criados via webhook/API ficavam com pipeline_id NULL
-- e nao apareciam no Kanban (que filtra por pipeline_id).
--
-- Duas camadas:
-- 1. Trigger BEFORE INSERT defende contra inserts sem pipeline_id
--    setando para o pipeline default da clinica.
-- 2. UPDATE backfilla leads orfaos ja existentes.
-- =============================================================

-- 1. Trigger: se pipeline_id vier NULL, resolve pro default da clinica
CREATE OR REPLACE FUNCTION public.set_lead_default_pipeline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.pipeline_id IS NULL AND NEW.clinic_id IS NOT NULL THEN
    SELECT id INTO NEW.pipeline_id
    FROM public.pipelines
    WHERE clinic_id = NEW.clinic_id AND is_default = true
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lead_default_pipeline ON public.leads;
CREATE TRIGGER trg_lead_default_pipeline
  BEFORE INSERT ON public.leads
  FOR EACH ROW
  EXECUTE FUNCTION public.set_lead_default_pipeline();

-- 2. Backfill leads orfaos: atribui ao pipeline default da clinica
UPDATE public.leads l
SET pipeline_id = p.id
FROM public.pipelines p
WHERE p.clinic_id = l.clinic_id
  AND p.is_default = true
  AND l.pipeline_id IS NULL;
