import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface NotificationTemplate {
  id: string;
  clinic_id: string;
  type: string;
  is_enabled: boolean;
  template_text: string;
  created_at: string;
  updated_at: string;
}

export interface AppointmentNotification {
  id: string;
  clinic_id: string;
  appointment_id: string;
  type: string;
  channel: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  error_message: string | null;
  message_content: string | null;
  recipient_phone: string | null;
  created_at: string;
}

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  confirmacao: "Confirmação",
  lembrete_1dia: "Lembrete 1 dia antes",
  lembrete_1hora: "Lembrete 1 hora antes",
  reagendamento: "Reagendamento",
  cancelamento: "Cancelamento",
};

export const TEMPLATE_PLACEHOLDERS = [
  { key: "{nome}", description: "Nome do paciente" },
  { key: "{profissional}", description: "Nome do profissional" },
  { key: "{data}", description: "Data da consulta" },
  { key: "{hora}", description: "Horário da consulta" },
  { key: "{nome_clinica}", description: "Nome da clínica" },
  { key: "{endereco_clinica}", description: "Endereço da clínica" },
];

export const useNotificationTemplates = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["notification-templates", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("notification_templates")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("type");
      if (error) throw error;
      return (data || []) as NotificationTemplate[];
    },
    enabled: !!clinicId,
  });
};

export const useUpdateTemplate = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      template_text,
    }: {
      id: string;
      template_text: string;
    }) => {
      const { error } = await supabase
        .from("notification_templates")
        .update({ template_text })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notification-templates"] });
      toast.success("Template atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useToggleTemplate = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      is_enabled,
    }: {
      id: string;
      is_enabled: boolean;
    }) => {
      const { error } = await supabase
        .from("notification_templates")
        .update({ is_enabled })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notification-templates"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useAppointmentNotifications = (appointmentId: string | undefined) => {
  return useQuery({
    queryKey: ["appointment-notifications", appointmentId],
    queryFn: async () => {
      if (!appointmentId) return [];
      const { data, error } = await supabase
        .from("appointment_notifications")
        .select("*")
        .eq("appointment_id", appointmentId)
        .order("scheduled_for", { ascending: true });
      if (error) throw error;
      return (data || []) as AppointmentNotification[];
    },
    enabled: !!appointmentId,
  });
};

export const renderTemplatePreview = (
  template: string,
  vars?: Record<string, string>
): string => {
  const defaults: Record<string, string> = {
    nome: "Maria Silva",
    profissional: "Dr. João Santos",
    data: "12/02/2026",
    hora: "14:00",
    nome_clinica: "Clínica Exemplo",
    endereco_clinica: "Rua das Flores, 123",
  };
  const merged = { ...defaults, ...vars };
  let result = template;
  for (const [key, value] of Object.entries(merged)) {
    result = result.split(`{${key}}`).join(value);
  }
  return result;
};

// Helper to create notifications for an appointment
export const createAppointmentNotifications = async (
  clinicId: string,
  appointmentId: string,
  appointmentDate: string,
  patientPhone: string | null
) => {
  // Fetch enabled templates
  const { data: templates, error: templatesError } = await supabase
    .from("notification_templates")
    .select("type, is_enabled")
    .eq("clinic_id", clinicId);

  if (templatesError) { console.error("Failed to fetch notification templates:", templatesError.message); return; }
  if (!templates) return;

  const enabledTypes = new Set(
    templates.filter((t: any) => t.is_enabled).map((t: any) => t.type)
  );

  const apptDate = new Date(appointmentDate);
  const now = new Date().toISOString();
  const notifications: any[] = [];

  // Confirmação - envio imediato
  if (enabledTypes.has("confirmacao")) {
    notifications.push({
      clinic_id: clinicId,
      appointment_id: appointmentId,
      type: "confirmacao",
      status: "scheduled",
      scheduled_for: now,
      recipient_phone: patientPhone,
    });
  }

  // Lembrete 1 dia antes
  if (enabledTypes.has("lembrete_1dia")) {
    const reminder1day = new Date(apptDate.getTime() - 24 * 60 * 60 * 1000);
    if (reminder1day > new Date()) {
      notifications.push({
        clinic_id: clinicId,
        appointment_id: appointmentId,
        type: "lembrete_1dia",
        status: "scheduled",
        scheduled_for: reminder1day.toISOString(),
        recipient_phone: patientPhone,
      });
    }
  }

  // Lembrete 1 hora antes
  if (enabledTypes.has("lembrete_1hora")) {
    const reminder1hour = new Date(apptDate.getTime() - 60 * 60 * 1000);
    if (reminder1hour > new Date()) {
      notifications.push({
        clinic_id: clinicId,
        appointment_id: appointmentId,
        type: "lembrete_1hora",
        status: "scheduled",
        scheduled_for: reminder1hour.toISOString(),
        recipient_phone: patientPhone,
      });
    }
  }

  if (notifications.length > 0) {
    const { error: insertError } = await supabase.from("appointment_notifications").insert(notifications);
    if (insertError) console.error("Failed to insert notifications:", insertError.message);
  }
};

// Helper to create cancellation notification and cancel pending ones
export const handleCancellationNotifications = async (
  clinicId: string,
  appointmentId: string,
  patientPhone: string | null
) => {
  // Cancel pending notifications
  await supabase
    .from("appointment_notifications")
    .update({ status: "cancelled" })
    .eq("appointment_id", appointmentId)
    .eq("status", "scheduled");

  // Fetch if cancellation template is enabled
  const { data: template } = await supabase
    .from("notification_templates")
    .select("is_enabled")
    .eq("clinic_id", clinicId)
    .eq("type", "cancelamento")
    .single();

  if (template?.is_enabled) {
    await supabase.from("appointment_notifications").insert({
      clinic_id: clinicId,
      appointment_id: appointmentId,
      type: "cancelamento",
      status: "scheduled",
      scheduled_for: new Date().toISOString(),
      recipient_phone: patientPhone,
    });
  }
};
