-- =============================================================================
-- MIGRATION: Trancar UPDATE de subscriptions por usuários comuns
-- =============================================================================
-- Achado: a policy "subscriptions_update" permitia que QUALQUER usuário logado
-- da clínica desse UPDATE na própria subscription (status, trial_ends_at,
-- plan_id). Como o acesso agora é controlado manualmente pelo platform_admin
-- (modelo sem self-service/pagamento), um usuário poderia se auto-setar como
-- 'active' ou estender o próprio trial via PATCH na API REST — furando o
-- SubscriptionGuard.
--
-- Correção: remover a permissão de UPDATE dos usuários comuns. Eles continuam
-- com SELECT (o guard precisa ler o status). Quem altera subscriptions:
--   • platform_admin  → policy "platform_admin_all_subscriptions" (FOR ALL)
--   • servidor         → service_role (ignora RLS)
-- Nenhum fluxo legítimo de usuário comum precisa escrever em subscriptions.
-- =============================================================================

DROP POLICY IF EXISTS "subscriptions_update" ON public.subscriptions;

-- Verificação:
-- - Usuário comum tentando PATCH subscriptions?id=eq.<own> → 0 rows (bloqueado)
-- - platform_admin alterando qualquer subscription → OK (policy FOR ALL)
-- - Trigger handle_new_user (SECURITY DEFINER) criando subscription → OK
