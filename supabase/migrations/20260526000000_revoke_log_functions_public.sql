-- =============================================================================
-- MIGRATION: Bloquear escrita anônima em log_error / _write_audit_log
-- =============================================================================
-- Achado do pentest (🟢/🟡 log-poisoning): anon ainda conseguia chamar essas
-- funções e poluir error_logs/audit_logs. A migration P1.1 (20260523000000)
-- já tinha feito `REVOKE ... FROM anon` em log_error, mas foi **no-op**: o grant
-- real é de PUBLIC (ACL `=X/postgres`), e anon herda via PUBLIC. (Mesma pegadinha
-- de FN-02 na KB.) Aqui revogamos de PUBLIC.
--
-- log_error: usada pelo frontend logado p/ reportar erro → mantém authenticated
--   (tem grant explícito), só tira anon (que vinha via PUBLIC).
-- _write_audit_log: helper interno chamado pelos triggers de auditoria
--   (SECURITY DEFINER, rodam como owner) → não precisa de anon nem authenticated;
--   revoga dos dois + PUBLIC. Triggers continuam funcionando (contexto definer).
-- =============================================================================

REVOKE EXECUTE ON FUNCTION public.log_error(text, text, text, jsonb, text, text) FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION public._write_audit_log(text, text, uuid, jsonb) FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- Verificação:
-- - has_function_privilege('anon', 'public.log_error(...)', 'EXECUTE') = false
-- - has_function_privilege('anon', 'public._write_audit_log(...)', 'EXECUTE') = false
-- - authenticated ainda executa log_error (grant explícito preservado)
-- - triggers de auditoria seguem gravando (chamam _write_audit_log como owner)
-- =============================================================================
