-- ============================================================
-- ESTOQUE — Contagem de estoque / inventário  [Fase 5.3]
-- ============================================================
-- Sessão de contagem física: registra qtd esperada vs contada por item; o
-- ajuste é aplicado depois como inventory_movements (reason='ajuste') pelo
-- client (useCreateMovement), corrigindo o saldo. RLS espelha inventory:
-- SELECT clinic-scoped (get_user_clinic_id), escrita só gestao. A tabela-filha
-- (itens) é protegida via EXISTS no parent (padrão purchase_order_items).

-- 1. Sessão de contagem
CREATE TABLE IF NOT EXISTS public.inventory_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'finalizada')),
  notes text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_counts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view counts for their clinic"
  ON public.inventory_counts FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao manages counts"
  ON public.inventory_counts FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  );

-- 2. Itens da contagem (esperado vs contado)
CREATE TABLE IF NOT EXISTS public.inventory_count_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  count_id uuid NOT NULL REFERENCES public.inventory_counts(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  expected_qty int NOT NULL DEFAULT 0,
  counted_qty int,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_count_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view count items via count"
  ON public.inventory_count_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.inventory_counts ic
    WHERE ic.id = count_id AND ic.clinic_id = public.get_user_clinic_id(auth.uid())
  ));

CREATE POLICY "Gestao manages count items via count"
  ON public.inventory_count_items FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.inventory_counts ic
    WHERE ic.id = count_id
      AND ic.clinic_id = public.get_user_clinic_id(auth.uid())
      AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  ));

CREATE INDEX IF NOT EXISTS idx_inventory_counts_clinic ON public.inventory_counts(clinic_id);
CREATE INDEX IF NOT EXISTS idx_inventory_counts_status ON public.inventory_counts(status);
CREATE INDEX IF NOT EXISTS idx_count_items_count ON public.inventory_count_items(count_id);

-- updated_at trigger (reusa a função existente do módulo de estoque)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_inventory_counts_updated_at') THEN
    CREATE TRIGGER update_inventory_counts_updated_at
      BEFORE UPDATE ON public.inventory_counts
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;
