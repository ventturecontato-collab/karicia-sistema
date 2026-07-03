-- =============================================
-- MÓDULO DE GESTÃO DE ESTOQUE - MIGRATION
-- =============================================

-- 1. Criar tabela de fornecedores (antes de referenciar em inventory_items)
CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name text NOT NULL,
  cnpj text,
  phone text,
  email text,
  address text,
  contact_person text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view suppliers for their clinic"
  ON public.suppliers FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage suppliers for their clinic"
  ON public.suppliers FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- 2. Adicionar novas colunas em inventory_items
ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS subcategory text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS lot_number text,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS sale_price decimal(10,2),
  ADD COLUMN IF NOT EXISTS ideal_quantity int DEFAULT 0,
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS anvisa_registration text,
  ADD COLUMN IF NOT EXISTS ncm text,
  ADD COLUMN IF NOT EXISTS is_perishable boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_controlled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS tags text[],
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id),
  ADD COLUMN IF NOT EXISTS delivery_days int;

-- 3. Criar tabela de movimentações de estoque
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('entrada', 'saida')),
  quantity int NOT NULL CHECK (quantity > 0),
  unit_cost decimal(10,2),
  total_cost decimal(10,2),
  reason text NOT NULL,
  lot_number text,
  expiry_date date,
  supplier_id uuid REFERENCES public.suppliers(id),
  invoice_number text,
  invoice_url text,
  notes text,
  performed_by uuid REFERENCES auth.users(id),
  related_consultation_id uuid REFERENCES public.consultations(id),
  movement_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view movements for their clinic"
  ON public.inventory_movements FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage movements for their clinic"
  ON public.inventory_movements FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- 4. Criar tabela de pedidos de compra
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.suppliers(id),
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'enviado', 'aguardando', 'recebido', 'cancelado')),
  total_amount decimal(10,2) DEFAULT 0,
  notes text,
  expected_delivery_date date,
  received_date date,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view orders for their clinic"
  ON public.purchase_orders FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

CREATE POLICY "Users can manage orders for their clinic"
  ON public.purchase_orders FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()));

-- 5. Criar tabela de itens do pedido
CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  quantity int NOT NULL CHECK (quantity > 0),
  unit_cost decimal(10,2),
  total_cost decimal(10,2)
);

ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view order items via order"
  ON public.purchase_order_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.purchase_orders po
    WHERE po.id = order_id AND po.clinic_id = public.get_user_clinic_id(auth.uid())
  ));

CREATE POLICY "Users can manage order items via order"
  ON public.purchase_order_items FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.purchase_orders po
    WHERE po.id = order_id AND po.clinic_id = public.get_user_clinic_id(auth.uid())
  ));

-- 6. Índices
CREATE INDEX IF NOT EXISTS idx_inventory_items_clinic ON public.inventory_items(clinic_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON public.inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_inventory_items_expiry ON public.inventory_items(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inventory_items_supplier ON public.inventory_items(supplier_id) WHERE supplier_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inventory_movements_item ON public.inventory_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_clinic ON public.inventory_movements(clinic_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_date ON public.inventory_movements(movement_date);
CREATE INDEX IF NOT EXISTS idx_suppliers_clinic ON public.suppliers(clinic_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_clinic ON public.purchase_orders(clinic_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON public.purchase_orders(status);

-- 7. Triggers para updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_suppliers_updated_at') THEN
    CREATE TRIGGER update_suppliers_updated_at
      BEFORE UPDATE ON public.suppliers
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_purchase_orders_updated_at') THEN
    CREATE TRIGGER update_purchase_orders_updated_at
      BEFORE UPDATE ON public.purchase_orders
      FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;
