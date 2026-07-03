-- Google Calendar bidirectional sync integration
-- One Google account per clinic

-- Columns to link appointments with Google Calendar events
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS google_event_id TEXT,
  ADD COLUMN IF NOT EXISTS google_calendar_id TEXT,
  ADD COLUMN IF NOT EXISTS sync_source TEXT DEFAULT 'local';
  -- sync_source: 'local' = created in system, 'google' = created via Google push

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_google_event
  ON public.appointments (google_event_id) WHERE google_event_id IS NOT NULL;

-- Table to store OAuth tokens per clinic
CREATE TABLE IF NOT EXISTS public.google_calendar_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  connected_by UUID NOT NULL REFERENCES auth.users(id),
  google_email TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  token_expiry TIMESTAMPTZ NOT NULL,
  calendar_id TEXT NOT NULL DEFAULT 'primary',
  sync_enabled BOOLEAN NOT NULL DEFAULT true,
  channel_id TEXT,
  channel_expiry TIMESTAMPTZ,
  sync_token TEXT,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(clinic_id)
);

ALTER TABLE public.google_calendar_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view gcal integration"
  ON public.google_calendar_integrations
  FOR SELECT TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Clinic members can manage gcal integration"
  ON public.google_calendar_integrations
  FOR ALL TO authenticated
  USING (clinic_id = public.get_user_clinic_id(auth.uid()))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()));
