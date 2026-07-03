-- ============================================================
-- FINANCEIRO — Métodos de pagamento gerenciáveis  [Fase 9.5]
-- ============================================================
-- Antes eram um enum hardcoded no front. Agora viram tabela por clínica,
-- editável. RLS espelha financial_categories: ver/gerenciar = gestão da clínica.

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'outro'
    CHECK (kind IN ('dinheiro', 'pix', 'cartao_credito', 'cartao_debito', 'boleto', 'transferencia', 'plano_saude', 'outro')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gestao can view payment methods"
  ON public.payment_methods FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'gestao'::public.app_role));

CREATE POLICY "Gestao can manage payment methods"
  ON public.payment_methods FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'gestao'::public.app_role));

CREATE INDEX IF NOT EXISTS idx_payment_methods_clinic ON public.payment_methods(clinic_id);

-- Trigger updated_at (reusa a função existente do projeto)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_payment_methods_updated_at') THEN
    CREATE TRIGGER update_payment_methods_updated_at
      BEFORE UPDATE ON public.payment_methods
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;

-- Seed: os 8 métodos que existiam no enum, para cada clínica existente.
INSERT INTO public.payment_methods (clinic_id, name, kind)
SELECT c.id, m.name, m.kind
FROM public.clinics c
CROSS JOIN (VALUES
  ('Dinheiro', 'dinheiro'),
  ('Cartão de Débito', 'cartao_debito'),
  ('Cartão de Crédito', 'cartao_credito'),
  ('PIX', 'pix'),
  ('Plano de Saúde', 'plano_saude'),
  ('Transferência', 'transferencia'),
  ('Boleto', 'boleto'),
  ('Outros', 'outro')
) AS m(name, kind)
WHERE NOT EXISTS (
  SELECT 1 FROM public.payment_methods pm WHERE pm.clinic_id = c.id
);
