
-- Create financial_categories table
CREATE TABLE public.financial_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('receita', 'despesa')),
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  icon_name TEXT NOT NULL DEFAULT 'Tag',
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(clinic_id, name, type)
);

-- Enable RLS
ALTER TABLE public.financial_categories ENABLE ROW LEVEL SECURITY;

-- RLS policies (same as financial_transactions)
CREATE POLICY "Gestao can manage categories"
ON public.financial_categories FOR ALL
USING ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'gestao'::app_role));

CREATE POLICY "Gestao can view categories"
ON public.financial_categories FOR SELECT
USING ((clinic_id = get_user_clinic_id(auth.uid())) AND has_role(auth.uid(), 'gestao'::app_role));

-- Updated_at trigger
CREATE TRIGGER update_financial_categories_updated_at
BEFORE UPDATE ON public.financial_categories
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed function
CREATE OR REPLACE FUNCTION public.seed_default_categories(p_clinic_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.financial_categories (clinic_id, name, type, color_hex, icon_name, is_default, keywords) VALUES
    -- Receitas
    (p_clinic_id, 'Consultas', 'receita', '#3B82F6', 'Stethoscope', true, ARRAY['consulta', 'atendimento', 'sessao']),
    (p_clinic_id, 'Procedimentos', 'receita', '#10B981', 'Wrench', true, ARRAY['procedimento', 'cirurgia', 'intervencao']),
    (p_clinic_id, 'Exames', 'receita', '#F59E0B', 'FileText', true, ARRAY['exame', 'laboratorio', 'diagnostico']),
    (p_clinic_id, 'Produtos', 'receita', '#8B5CF6', 'ShoppingCart', true, ARRAY['produto', 'venda', 'mercadoria']),
    (p_clinic_id, 'Mensalidade', 'receita', '#EC4899', 'CreditCard', true, ARRAY['mensalidade', 'assinatura', 'plano']),
    (p_clinic_id, 'Outros', 'receita', '#64748B', 'Tag', true, ARRAY[]::text[]),
    -- Despesas
    (p_clinic_id, 'Salários', 'despesa', '#EF4444', 'Banknote', true, ARRAY['salario', 'folha', 'pagamento', 'funcionario']),
    (p_clinic_id, 'Aluguel', 'despesa', '#F97316', 'Building', true, ARRAY['aluguel', 'locacao', 'imovel']),
    (p_clinic_id, 'Materiais', 'despesa', '#06B6D4', 'Wrench', true, ARRAY['material', 'insumo', 'suprimento']),
    (p_clinic_id, 'Equipamentos', 'despesa', '#6366F1', 'Monitor', true, ARRAY['equipamento', 'maquina', 'aparelho']),
    (p_clinic_id, 'Contas', 'despesa', '#14B8A6', 'Zap', true, ARRAY['conta', 'agua', 'luz', 'energia', 'internet', 'telefone']),
    (p_clinic_id, 'Marketing', 'despesa', '#D946EF', 'TrendingUp', true, ARRAY['marketing', 'publicidade', 'anuncio', 'propaganda']),
    (p_clinic_id, 'Impostos', 'despesa', '#78716C', 'Shield', true, ARRAY['imposto', 'taxa', 'tributo', 'guia']),
    (p_clinic_id, 'Outros', 'despesa', '#64748B', 'Tag', true, ARRAY[]::text[])
  ON CONFLICT (clinic_id, name, type) DO NOTHING;
END;
$$;

-- Trigger for new clinics
CREATE OR REPLACE FUNCTION public.trigger_seed_default_categories()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.seed_default_categories(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER seed_categories_on_clinic_insert
AFTER INSERT ON public.clinics
FOR EACH ROW EXECUTE FUNCTION public.trigger_seed_default_categories();

-- Seed for existing clinics
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.clinics LOOP
    PERFORM public.seed_default_categories(r.id);
  END LOOP;
END;
$$;
