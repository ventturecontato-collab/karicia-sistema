-- Add channel_resource_id for proper channel.stop() and timezone for dynamic tz support
ALTER TABLE public.google_calendar_integrations
  ADD COLUMN IF NOT EXISTS channel_resource_id text,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/Sao_Paulo';
