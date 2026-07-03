-- Habilita o papel `recepcao` no nível de DADOS (RLS), espelhando o que ele já
-- pode VER pela camada de features: Pacientes, Agendamentos, CRM/Leads,
-- Consultas (ver) e gerar vendas (via RPC, sem expor o Financeiro).
-- Policies aditivas (PERMISSIVE) → combinam por OR com as de gestao/medico.

-- Pacientes (criar/editar)
DROP POLICY IF EXISTS "Recepcao manage patients" ON public.patients;
CREATE POLICY "Recepcao manage patients" ON public.patients
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- Agendamentos (criar/editar)
DROP POLICY IF EXISTS "Recepcao manage appointments" ON public.appointments;
CREATE POLICY "Recepcao manage appointments" ON public.appointments
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- CRM: leads
DROP POLICY IF EXISTS "Recepcao manage leads" ON public.leads;
CREATE POLICY "Recepcao manage leads" ON public.leads
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- CRM: mensagens de leads
DROP POLICY IF EXISTS "Recepcao manage lead_messages" ON public.lead_messages;
CREATE POLICY "Recepcao manage lead_messages" ON public.lead_messages
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- CRM: estágios do pipeline (ver o kanban)
DROP POLICY IF EXISTS "Recepcao view pipeline_stages" ON public.pipeline_stages;
CREATE POLICY "Recepcao view pipeline_stages" ON public.pipeline_stages
  FOR SELECT
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- Orçamentos (criar/editar)
DROP POLICY IF EXISTS "Recepcao manage quotes" ON public.quotes;
CREATE POLICY "Recepcao manage quotes" ON public.quotes
  FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'recepcao'::public.app_role));

-- Itens dos orçamentos (via orçamento)
DROP POLICY IF EXISTS "Recepcao manage quote_items" ON public.quote_items;
CREATE POLICY "Recepcao manage quote_items" ON public.quote_items
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_items.quote_id
      AND q.clinic_id = public.get_user_clinic_id(auth.uid())
      AND public.has_role(auth.uid(), 'recepcao'::public.app_role)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.quotes q
    WHERE q.id = quote_items.quote_id
      AND q.clinic_id = public.get_user_clinic_id(auth.uid())
      AND public.has_role(auth.uid(), 'recepcao'::public.app_role)
  ));

-- Gerar venda (lançamento a receber) sem dar RLS de Financeiro à recepção.
-- SECURITY DEFINER COM guard de clínica + papel.
CREATE OR REPLACE FUNCTION public.create_sale_transaction(
  p_clinic_id uuid,
  p_amount numeric,
  p_description text,
  p_due_date date,
  p_date date
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_clinic_id IS NULL OR p_clinic_id <> public.get_user_clinic_id(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: clinic mismatch';
  END IF;
  IF NOT (
    public.has_role(auth.uid(), 'gestao'::public.app_role)
    OR public.has_role(auth.uid(), 'gestor_unidade'::public.app_role)
    OR public.has_role(auth.uid(), 'admin_corporativo'::public.app_role)
    OR public.has_role(auth.uid(), 'financeiro'::public.app_role)
    OR public.has_role(auth.uid(), 'medico'::public.app_role)
    OR public.has_role(auth.uid(), 'recepcao'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'Unauthorized: role';
  END IF;

  INSERT INTO public.financial_transactions
    (clinic_id, type, amount, category, description, date, due_date, status)
  VALUES
    (p_clinic_id, 'receita', p_amount, 'Vendas', p_description, p_date, p_due_date, 'pendente')
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_transaction(uuid, numeric, text, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_sale_transaction(uuid, numeric, text, date, date) TO authenticated;
