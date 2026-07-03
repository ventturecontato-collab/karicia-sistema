-- ============================================================
-- ESTOQUE — Itens Abertos (frascos abertos / validade pós-abertura)  [Fase 5.2]
-- ============================================================
-- Rastreia unidades abertas/em uso com validade pós-abertura (botox,
-- preenchedor, anestésico — controle sanitário). RLS espelha as tabelas de
-- inventory: SELECT clinic-scoped (get_user_clinic_id), escrita só gestao.

CREATE TABLE IF NOT EXISTS public.inventory_opened_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  opened_at timestamptz NOT NULL DEFAULT now(),
  opened_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso', 'finalizado', 'descartado')),
  lot_number text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_opened_items ENABLE ROW LEVEL SECURITY;

-- View: qualquer membro da clínica (espelha inventory_movements SELECT)
CREATE POLICY "Users can view opened items for their clinic"
  ON public.inventory_opened_items FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- Write: só gestao (espelha "Gestao manages movements")
CREATE POLICY "Gestao manages opened items"
  ON public.inventory_opened_items FOR ALL
  USING (
    clinic_id = public.get_user_clinic_id(auth.uid())
    AND public.has_role(auth.uid(), 'gestao'::public.app_role)
  );

CREATE INDEX IF NOT EXISTS idx_opened_items_clinic ON public.inventory_opened_items(clinic_id);
CREATE INDEX IF NOT EXISTS idx_opened_items_item ON public.inventory_opened_items(item_id);
CREATE INDEX IF NOT EXISTS idx_opened_items_status ON public.inventory_opened_items(status);
