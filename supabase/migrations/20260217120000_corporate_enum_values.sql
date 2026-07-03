-- =============================================================================
-- PRE-MIGRATION: Add corporate enum values to app_role
-- Must run in separate transaction BEFORE corporate_multiunit migration
-- (PostgreSQL does not allow using new enum values in same transaction)
-- =============================================================================

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'admin_corporativo';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'diretor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'gestor_unidade';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'recepcao';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'financeiro';
