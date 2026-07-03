
-- Create payment_alerts table
CREATE TABLE public.payment_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES public.financial_transactions(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL, -- 'due_today', 'due_soon', 'overdue'
  alert_level TEXT NOT NULL, -- 'red', 'yellow', 'blue', 'urgent'
  channel TEXT NOT NULL DEFAULT 'in_app', -- 'in_app', 'email', 'whatsapp'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'sent', 'read', 'dismissed'
  message_content TEXT,
  sent_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create payment_alert_settings table
CREATE TABLE public.payment_alert_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id UUID NOT NULL UNIQUE REFERENCES public.clinics(id) ON DELETE CASCADE,
  alerts_enabled BOOLEAN NOT NULL DEFAULT true,
  channels TEXT[] NOT NULL DEFAULT '{in_app}',
  advance_days INT[] NOT NULL DEFAULT '{1,3,7}',
  send_hour INT NOT NULL DEFAULT 8,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_alert_settings ENABLE ROW LEVEL SECURITY;

-- RLS for payment_alerts (same as financial_transactions)
CREATE POLICY "Gestao can manage payment_alerts"
  ON public.payment_alerts FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

CREATE POLICY "Gestao can view payment_alerts"
  ON public.payment_alerts FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- RLS for payment_alert_settings
CREATE POLICY "Gestao can manage alert_settings"
  ON public.payment_alert_settings FOR ALL
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

CREATE POLICY "Gestao can view alert_settings"
  ON public.payment_alert_settings FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()) AND has_role(auth.uid(), 'gestao'::app_role));

-- Indexes
CREATE INDEX idx_payment_alerts_clinic_status ON public.payment_alerts(clinic_id, status);
CREATE INDEX idx_payment_alerts_transaction ON public.payment_alerts(transaction_id);
CREATE INDEX idx_payment_alerts_created ON public.payment_alerts(created_at);

-- Updated_at trigger for settings
CREATE TRIGGER update_payment_alert_settings_updated_at
  BEFORE UPDATE ON public.payment_alert_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
