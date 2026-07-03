ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS chat_link text
  GENERATED ALWAYS AS (
    'https://app-ventturehealth.g1qdop.easypanel.host/crm/chat/' || id::text
  ) STORED;
