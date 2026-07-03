
-- Tabela de notificacoes de agendamentos
CREATE TABLE public.appointment_notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  type text NOT NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  status text NOT NULL DEFAULT 'scheduled',
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz,
  error_message text,
  message_content text,
  recipient_phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indices
CREATE INDEX idx_notifications_status_scheduled ON public.appointment_notifications(status, scheduled_for);
CREATE INDEX idx_notifications_appointment ON public.appointment_notifications(appointment_id);
CREATE INDEX idx_notifications_clinic ON public.appointment_notifications(clinic_id);

-- RLS
ALTER TABLE public.appointment_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view notifications"
  ON public.appointment_notifications FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao/Medico can manage notifications"
  ON public.appointment_notifications FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND (has_role(auth.uid(), 'gestao'::app_role) OR has_role(auth.uid(), 'medico'::app_role))
  );

-- Tabela de templates de notificacao
CREATE TABLE public.notification_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  clinic_id uuid NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  type text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  template_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(clinic_id, type)
);

-- Indices
CREATE INDEX idx_templates_clinic ON public.notification_templates(clinic_id);

-- RLS
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinic members can view templates"
  ON public.notification_templates FOR SELECT
  USING (clinic_id = get_user_clinic_id(auth.uid()));

CREATE POLICY "Gestao can manage templates"
  ON public.notification_templates FOR ALL
  USING (
    clinic_id = get_user_clinic_id(auth.uid())
    AND has_role(auth.uid(), 'gestao'::app_role)
  );

-- Trigger updated_at
CREATE TRIGGER update_notification_templates_updated_at
  BEFORE UPDATE ON public.notification_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Funcao para seed de templates padrao quando clinica e criada
CREATE OR REPLACE FUNCTION public.seed_notification_templates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  INSERT INTO public.notification_templates (clinic_id, type, template_text) VALUES
    (NEW.id, 'confirmacao', 'Ola {nome}! Sua consulta com {profissional} foi agendada para {data} as {hora}. Clinica {nome_clinica}.'),
    (NEW.id, 'lembrete_1dia', 'Lembrete: Voce tem consulta amanha ({data}) as {hora} com {profissional}. Confirme sua presenca.'),
    (NEW.id, 'lembrete_1hora', 'Sua consulta e daqui 1 hora ({hora}). Endereco: {endereco_clinica}.'),
    (NEW.id, 'reagendamento', 'Ola {nome}! Sua consulta foi reagendada para {data} as {hora} com {profissional}. Clinica {nome_clinica}.'),
    (NEW.id, 'cancelamento', 'Ola {nome}. Sua consulta de {data} as {hora} com {profissional} foi cancelada. Entre em contato para reagendar.');
  RETURN NEW;
END;
$$;

CREATE TRIGGER seed_templates_on_clinic_create
  AFTER INSERT ON public.clinics
  FOR EACH ROW
  EXECUTE FUNCTION public.seed_notification_templates();
