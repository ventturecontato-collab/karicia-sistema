-- API Keys for external integrations
CREATE TABLE IF NOT EXISTS public.api_keys (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id     uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name          text NOT NULL,
  key_hash      text NOT NULL UNIQUE,
  key_prefix    text NOT NULL,
  scopes        text[] NOT NULL DEFAULT '{}',
  rate_limit    integer NOT NULL DEFAULT 60,
  is_active     boolean NOT NULL DEFAULT true,
  last_used_at  timestamptz,
  expires_at    timestamptz,
  created_by    uuid REFERENCES public.profiles(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_clinic ON public.api_keys(clinic_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON public.api_keys(key_hash);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "api_keys_clinic_policy" ON public.api_keys
  FOR ALL USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- API Access Logs
CREATE TABLE IF NOT EXISTS public.api_access_logs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id      uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  clinic_id       uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  method          text NOT NULL,
  path            text NOT NULL,
  status_code     integer NOT NULL,
  ip_address      text,
  user_agent      text,
  response_time_ms integer,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_access_logs_key ON public.api_access_logs(api_key_id);
CREATE INDEX IF NOT EXISTS idx_api_access_logs_clinic_date ON public.api_access_logs(clinic_id, created_at DESC);

ALTER TABLE public.api_access_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "api_access_logs_clinic_policy" ON public.api_access_logs
  FOR ALL USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- API Webhooks (outbound)
CREATE TABLE IF NOT EXISTS public.api_webhooks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id         uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  api_key_id        uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  url               text NOT NULL,
  events            text[] NOT NULL DEFAULT '{}',
  secret            text NOT NULL,
  is_active         boolean NOT NULL DEFAULT true,
  last_triggered_at timestamptz,
  last_status_code  integer,
  failure_count     integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_webhooks_clinic ON public.api_webhooks(clinic_id);

ALTER TABLE public.api_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "api_webhooks_clinic_policy" ON public.api_webhooks
  FOR ALL USING (clinic_id = public.get_user_clinic_id(auth.uid()));
