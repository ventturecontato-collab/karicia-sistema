import { useQuery } from "@tanstack/react-query";
import { startOfDay } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePaymentAlerts } from "@/hooks/usePaymentAlerts";

export type NotificationSource = "payment" | "lead_new" | "lead_message" | "appointment";

export interface NotificationItem {
  id: string;
  source: NotificationSource;
  title: string;
  description: string;
  createdAt: string;
  to: string;
  level?: string;
  unread: boolean;
}

interface LeadFeedRow {
  id: string;
  name: string;
  status: string;
  unread_messages: number | null;
  last_message_direction: string | null;
  last_message_content: string | null;
  last_interaction_at: string | null;
  created_at: string;
}

interface ApptFeedRow {
  id: string;
  date: string;
  status: string;
  appointment_type: string | null;
  type: string | null;
  patients: { full_name: string } | null;
}

/**
 * Feed agregado de notificações para o sino do top bar. 100% leitura, sem schema
 * novo: combina alertas de pagamento, leads novos não respondidos, mensagens de
 * leads não respondidas e os agendamentos de hoje/futuros. Os itens de lead somem
 * sozinhos quando respondidos (trigger seta last_message_direction='outbound') ou
 * quando o chat é aberto (RPC zera unread_messages) — o realtime invalida ["leads"].
 */
export function useNotificationsFeed() {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { alerts, markRead, dismissAll } = usePaymentAlerts();

  const leadsQuery = useQuery({
    queryKey: ["notifications-leads", clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select(
          "id,name,status,unread_messages,last_message_direction,last_message_content,last_interaction_at,created_at",
        )
        .eq("clinic_id", clinicId as string)
        .order("last_interaction_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data as unknown as LeadFeedRow[]) ?? [];
    },
    enabled: !!clinicId,
    staleTime: 30_000,
  });

  const apptQuery = useQuery({
    queryKey: ["notifications-appointments", clinicId],
    queryFn: async () => {
      const todayStart = startOfDay(new Date()).toISOString();
      const { data, error } = await supabase
        .from("appointments")
        .select("id,date,status,appointment_type,type,patients(full_name)")
        .eq("clinic_id", clinicId as string)
        .gte("date", todayStart)
        .neq("status", "cancelada")
        .order("date", { ascending: true })
        .limit(10);
      if (error) throw error;
      return (data as unknown as ApptFeedRow[]) ?? [];
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  const items: NotificationItem[] = [];

  for (const a of alerts) {
    items.push({
      id: `payment:${a.id}`,
      source: "payment",
      title: "Alerta de pagamento",
      description: a.message_content ?? "Cobrança pendente requer atenção.",
      createdAt: a.created_at,
      to: "/financeiro?tab=receber",
      level: a.alert_level,
      unread: a.status !== "read",
    });
  }

  for (const l of leadsQuery.data ?? []) {
    const isNew = l.status === "novo" && l.last_message_direction !== "outbound";
    const isUnanswered =
      l.status !== "novo" &&
      (l.unread_messages ?? 0) > 0 &&
      l.last_message_direction === "inbound";

    if (isNew) {
      items.push({
        id: `lead:${l.id}`,
        source: "lead_new",
        title: `Novo lead: ${l.name}`,
        description: l.last_message_content ?? "Lead novo aguardando contato.",
        createdAt: l.created_at,
        to: `/crm/chat/${l.id}`,
        unread: true,
      });
    } else if (isUnanswered) {
      items.push({
        id: `lead:${l.id}`,
        source: "lead_message",
        title: l.name,
        description: l.last_message_content ?? "Mensagem não respondida.",
        createdAt: l.last_interaction_at ?? l.created_at,
        to: `/crm/chat/${l.id}`,
        unread: true,
      });
    }
  }

  for (const ap of apptQuery.data ?? []) {
    const patientName = ap.patients?.full_name ?? "Paciente";
    items.push({
      id: `appt:${ap.id}`,
      source: "appointment",
      title: `Agendamento: ${patientName}`,
      description: ap.appointment_type || ap.type || "Consulta",
      createdAt: ap.date,
      to: "/agenda",
      unread: false,
    });
  }

  items.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));

  const unreadCount = items.filter((i) => i.unread).length;
  const hasUnreadPayments = alerts.some((a) => a.status !== "read");

  return { items, unreadCount, hasUnreadPayments, markRead, dismissAll };
}

export default useNotificationsFeed;
