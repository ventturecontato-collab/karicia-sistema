-- ============================================================
-- VENDAS — link orçamento → transação financeira  [Fase 10.2c]
-- ============================================================
-- Ao aprovar um orçamento, o app cria uma receita em financial_transactions e
-- guarda o id aqui (idempotência: não relança se já houver). RLS de quotes já
-- existe (Fase 10.1) — só adiciona coluna.

ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS financial_transaction_id uuid
    REFERENCES public.financial_transactions(id) ON DELETE SET NULL;
