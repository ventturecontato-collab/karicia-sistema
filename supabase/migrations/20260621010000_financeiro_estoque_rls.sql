-- Habilita os papéis `financeiro` e `estoque` no nível de DADOS (RLS),
-- espelhando o que já podem VER pela camada de features.
-- Policies aditivas (PERMISSIVE) → combinam por OR com as de gestao.

-- ===== FINANCEIRO: manage+view nas tabelas do módulo =====
DROP POLICY IF EXISTS "Financeiro manage bank_accounts" ON public.bank_accounts;
CREATE POLICY "Financeiro manage bank_accounts" ON public.bank_accounts FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage bank_imports" ON public.bank_imports;
CREATE POLICY "Financeiro manage bank_imports" ON public.bank_imports FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage bank_transactions" ON public.bank_transactions;
CREATE POLICY "Financeiro manage bank_transactions" ON public.bank_transactions FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage financial_categories" ON public.financial_categories;
CREATE POLICY "Financeiro manage financial_categories" ON public.financial_categories FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage financial_goals" ON public.financial_goals;
CREATE POLICY "Financeiro manage financial_goals" ON public.financial_goals FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage financial_transactions" ON public.financial_transactions;
CREATE POLICY "Financeiro manage financial_transactions" ON public.financial_transactions FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage payment_alerts" ON public.payment_alerts;
CREATE POLICY "Financeiro manage payment_alerts" ON public.payment_alerts FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage payment_alert_settings" ON public.payment_alert_settings;
CREATE POLICY "Financeiro manage payment_alert_settings" ON public.payment_alert_settings FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

DROP POLICY IF EXISTS "Financeiro manage payment_methods" ON public.payment_methods;
CREATE POLICY "Financeiro manage payment_methods" ON public.payment_methods FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'financeiro'::public.app_role));

-- ===== ESTOQUE: produtos (criar/editar). Movimentações/pedidos/fornecedores já são clinic-scoped =====
DROP POLICY IF EXISTS "Estoque manage inventory_items" ON public.inventory_items;
CREATE POLICY "Estoque manage inventory_items" ON public.inventory_items FOR ALL
  USING (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'estoque'::public.app_role))
  WITH CHECK (clinic_id = public.get_user_clinic_id(auth.uid()) AND public.has_role(auth.uid(), 'estoque'::public.app_role));
