import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface ClinicNotification {
  id: string;
  appointment_id: string;
  type: string;
  channel: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  error_message: string | null;
  recipient_phone: string | null;
  recipient_name: string | null;
}

// Join aninhado (appointment → patient) ainda não tipado nos tipos gerados aqui.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/**
 * Histórico de notificações de TODA a clínica (Central de Notificações).
 * Read-only: lê appointment_notifications scopado por clinic_id (RLS de SELECT
 * por membro da clínica já existe). Resolve o nome do destinatário via o
 * agendamento → paciente.
 */
export const useClinicNotifications = (enabled = true) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["clinic-notifications", clinicId],
    enabled: enabled && !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<ClinicNotification[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb
        .from("appointment_notifications")
        .select(
          `id, appointment_id, type, channel, status, scheduled_for, sent_at, error_message, recipient_phone,
           appointment:appointments(patient:patients(full_name))`,
        )
        .eq("clinic_id", clinicId)
        .order("scheduled_for", { ascending: false });
      if (error) throw error;

      return ((data ?? []) as Record<string, unknown>[]).map((r) => {
        const appt = r.appointment as { patient?: { full_name?: string } } | null;
        return {
          id: r.id as string,
          appointment_id: r.appointment_id as string,
          type: r.type as string,
          channel: (r.channel as string) ?? "whatsapp",
          status: r.status as string,
          scheduled_for: r.scheduled_for as string,
          sent_at: (r.sent_at as string) ?? null,
          error_message: (r.error_message as string) ?? null,
          recipient_phone: (r.recipient_phone as string) ?? null,
          recipient_name: appt?.patient?.full_name ?? null,
        };
      });
    },
  });
};
