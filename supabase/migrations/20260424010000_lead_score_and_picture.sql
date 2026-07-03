-- Lead score (0-100) para qualificação pelo SDR e foto de perfil do WhatsApp

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS lead_score smallint
    CHECK (lead_score IS NULL OR (lead_score BETWEEN 0 AND 100)),
  ADD COLUMN IF NOT EXISTS profile_picture_url text,
  ADD COLUMN IF NOT EXISTS profile_picture_fetched_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_leads_clinic_score
  ON public.leads(clinic_id, lead_score DESC)
  WHERE lead_score IS NOT NULL;
