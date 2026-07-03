-- =============================================================================
-- MIGRATION: Add platform_admin role to app_role enum
-- =============================================================================
-- platform_admin é o role do dono da plataforma (cross-clinic).
-- ALTER TYPE ADD VALUE precisa estar isolado da transação que USA o valor,
-- então separamos esta migration da que cria policies/promove usuário.
-- =============================================================================

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'platform_admin';
