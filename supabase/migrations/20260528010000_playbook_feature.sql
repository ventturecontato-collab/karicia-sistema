-- =============================================================================
-- MIGRATION: Playbook de objeções (copiloto do SDR no chat do lead)
-- =============================================================================
-- Port consolidado das migrations v1→sprint10 de outro sistema, adaptado:
--   • Tenancy key clinic_id (não company_id).
--   • Trigger reusa public.update_updated_at_column() já existente.
--   • Sem module_permissions (sistema não tem); controle só por roles na RLS.
--   • Vai direto pro schema final (sem v2 legacy / sem migração de dados).
--   • Mantém o feature da Sprint 10 (color customizada por objection).
--
-- Modelo:
--   playbook_objections       — cada objeção (PreÇo, Tempo, ...) com cor pra UI
--   playbook_steps            — momentos da conversa (passo 1, 2, ...)
--   playbook_step_lead_msgs   — variações do que o lead pode dizer no passo
--   playbook_step_responses   — variações da resposta do SDR (com mídia anexa opcional)
--
-- RLS:
--   SELECT: qualquer membro da clínica.
--   WRITE:  gestao | admin_corporativo | diretor (frontend canEdit
--           inclui platform_admin que já é coberto via has_role).
--
-- Storage:
--   bucket 'playbook-media' privado, path {clinic_id}/{objection_id}/{uuid}.{ext}
--   (mesmo padrão de patient-files e whatsapp-media).
-- =============================================================================

-- ─── Tabelas ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.playbook_objections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text,
  description text,
  color text DEFAULT '#3b82f6',           -- borda esquerda no PlaybookPanel
  order_index int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS playbook_objections_clinic_idx
  ON public.playbook_objections(clinic_id, is_active, order_index);

CREATE TABLE IF NOT EXISTS public.playbook_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  objection_id uuid NOT NULL REFERENCES public.playbook_objections(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  order_index int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS playbook_steps_objection_idx
  ON public.playbook_steps(objection_id, order_index);

CREATE TABLE IF NOT EXISTS public.playbook_step_lead_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  step_id uuid NOT NULL REFERENCES public.playbook_steps(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  body text NOT NULL,
  order_index int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS playbook_step_lead_messages_step_idx
  ON public.playbook_step_lead_messages(step_id, order_index);

CREATE TABLE IF NOT EXISTS public.playbook_step_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  step_id uuid NOT NULL REFERENCES public.playbook_steps(id) ON DELETE CASCADE,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  body text NOT NULL,
  media_path text,
  media_type text CHECK (media_type IS NULL OR media_type IN ('image','video','document')),
  media_mimetype text,
  media_filename text,
  order_index int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS playbook_step_responses_step_idx
  ON public.playbook_step_responses(step_id, order_index);

-- ─── RLS ────────────────────────────────────────────────────────────────────

ALTER TABLE public.playbook_objections          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playbook_steps               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playbook_step_lead_messages  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playbook_step_responses      ENABLE ROW LEVEL SECURITY;

-- playbook_objections ------------------------------------------------------
DROP POLICY IF EXISTS playbook_objections_clinic_select ON public.playbook_objections;
CREATE POLICY playbook_objections_clinic_select ON public.playbook_objections
  FOR SELECT USING (clinic_id = public.get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS playbook_objections_admin_write ON public.playbook_objections;
CREATE POLICY playbook_objections_admin_write ON public.playbook_objections
  FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  )
  WITH CHECK (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- playbook_steps -----------------------------------------------------------
DROP POLICY IF EXISTS playbook_steps_clinic_select ON public.playbook_steps;
CREATE POLICY playbook_steps_clinic_select ON public.playbook_steps
  FOR SELECT USING (clinic_id = public.get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS playbook_steps_admin_write ON public.playbook_steps;
CREATE POLICY playbook_steps_admin_write ON public.playbook_steps
  FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  )
  WITH CHECK (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- playbook_step_lead_messages ----------------------------------------------
DROP POLICY IF EXISTS playbook_lead_msgs_clinic_select ON public.playbook_step_lead_messages;
CREATE POLICY playbook_lead_msgs_clinic_select ON public.playbook_step_lead_messages
  FOR SELECT USING (clinic_id = public.get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS playbook_lead_msgs_admin_write ON public.playbook_step_lead_messages;
CREATE POLICY playbook_lead_msgs_admin_write ON public.playbook_step_lead_messages
  FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  )
  WITH CHECK (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- playbook_step_responses --------------------------------------------------
DROP POLICY IF EXISTS playbook_step_resp_clinic_select ON public.playbook_step_responses;
CREATE POLICY playbook_step_resp_clinic_select ON public.playbook_step_responses
  FOR SELECT USING (clinic_id = public.get_user_clinic_id(auth.uid()));

DROP POLICY IF EXISTS playbook_step_resp_admin_write ON public.playbook_step_responses;
CREATE POLICY playbook_step_resp_admin_write ON public.playbook_step_responses
  FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  )
  WITH CHECK (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- ─── Triggers updated_at ────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS update_playbook_objections_updated_at ON public.playbook_objections;
CREATE TRIGGER update_playbook_objections_updated_at
  BEFORE UPDATE ON public.playbook_objections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_playbook_steps_updated_at ON public.playbook_steps;
CREATE TRIGGER update_playbook_steps_updated_at
  BEFORE UPDATE ON public.playbook_steps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_playbook_step_lead_messages_updated_at ON public.playbook_step_lead_messages;
CREATE TRIGGER update_playbook_step_lead_messages_updated_at
  BEFORE UPDATE ON public.playbook_step_lead_messages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_playbook_step_responses_updated_at ON public.playbook_step_responses;
CREATE TRIGGER update_playbook_step_responses_updated_at
  BEFORE UPDATE ON public.playbook_step_responses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─── Storage bucket privado ─────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public)
VALUES ('playbook-media', 'playbook-media', false)
ON CONFLICT (id) DO NOTHING;

-- SELECT: membros da clínica (path começa com <clinic_id>/)
DROP POLICY IF EXISTS playbook_media_select ON storage.objects;
CREATE POLICY playbook_media_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'playbook-media'
    AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
  );

-- INSERT: só gestão da clínica
DROP POLICY IF EXISTS playbook_media_insert ON storage.objects;
CREATE POLICY playbook_media_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'playbook-media'
    AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- UPDATE: só gestão da clínica
DROP POLICY IF EXISTS playbook_media_update ON storage.objects;
CREATE POLICY playbook_media_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'playbook-media'
    AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- DELETE: só gestão da clínica
DROP POLICY IF EXISTS playbook_media_delete ON storage.objects;
CREATE POLICY playbook_media_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'playbook-media'
    AND (storage.foldername(name))[1] = public.get_user_clinic_id(auth.uid())::text
    AND (
      public.has_role(auth.uid(), 'gestao'::public.app_role)
      OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
      OR public.has_role(auth.uid(), 'diretor'::public.app_role)
    )
  );

-- =============================================================================
-- Verificação pós-deploy:
-- - SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename LIKE 'playbook_%'; → 8
-- - anon GET /rest/v1/playbook_objections → 0 linhas (RLS)
-- - anon GET /storage/v1/object/playbook-media/<path> → 401/403
-- =============================================================================
