-- ============================================================
-- VENDAS — Orçamentos (quotes)  [Fase 10.1]
-- ============================================================
-- Orçamento genérico (estética): vinculado a paciente OU lead, com itens de
-- procedimento. RLS espelha inventory/payment_methods: SELECT por membro da
-- clínica; escrita só gestão. Itens protegidos via EXISTS no parent.

CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Orçamento',
  status text NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'enviado', 'aprovado', 'recusado', 'expirado')),
  discount_percent numeric NOT NULL DEFAULT 0,
  discount_value numeric NOT NULL DEFAULT 0,
  subtotal numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  valid_until date,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quotes_has_target CHECK (patient_id IS NOT NULL OR lead_id IS NOT NULL)
);

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view quotes for their clinic"
  ON public.quotes FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao manages quotes"
  ON public.quotes FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  );

CREATE INDEX IF NOT EXISTS idx_quotes_clinic_status ON public.quotes(clinic_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotes_patient ON public.quotes(patient_id) WHERE patient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_quotes_lead ON public.quotes(lead_id) WHERE lead_id IS NOT NULL;

-- Itens do orçamento
CREATE TABLE IF NOT EXISTS public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  procedure_id uuid REFERENCES public.dental_procedures_catalog(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity int NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0
);

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view quote items via quote"
  ON public.quote_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_id AND q.clinic_id = public.get_user_clinic_id(auth.uid())
  ));

CREATE POLICY "Gestao manages quote items via quote"
  ON public.quote_items FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_id
      AND q.clinic_id = public.get_user_clinic_id(auth.uid())
      AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  ));

CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON public.quote_items(quote_id);

-- Trigger updated_at (reusa função existente)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_quotes_updated_at') THEN
    CREATE TRIGGER update_quotes_updated_at
      BEFORE UPDATE ON public.quotes
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;
