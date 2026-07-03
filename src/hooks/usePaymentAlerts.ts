import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface PaymentAlert {
  id: string;
  clinic_id: string;
  transaction_id: string;
  alert_type: string;
  alert_level: string;
  channel: string;
  status: string;
  message_content: string | null;
  sent_at: string | null;
  read_at: string | null;
  created_at: string;
}

export interface PaymentAlertSettings {
  id: string;
  clinic_id: string;
  alerts_enabled: boolean;
  channels: string[];
  advance_days: number[];
  send_hour: number;
  created_at: string;
  updated_at: string;
}

const LEVEL_ORDER: Record<string, number> = { urgent: 0, red: 1, yellow: 2, blue: 3 };

export function usePaymentAlerts() {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const qc = useQueryClient();

  const alertsQuery = useQuery({
    queryKey: ["payment-alerts", clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_alerts")
        .select("*")
        .eq("clinic_id", clinicId as string)
        .in("status", ["pending", "sent"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as unknown as PaymentAlert[]).sort(
        (a, b) => (LEVEL_ORDER[a.alert_level] ?? 9) - (LEVEL_ORDER[b.alert_level] ?? 9)
      );
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  const alertCount = alertsQuery.data?.length ?? 0;

  const dismissAlert = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("payment_alerts")
        .update({ status: "dismissed" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payment-alerts"] }),
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("payment_alerts")
        .update({ status: "read", read_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payment-alerts"] }),
  });

  const dismissAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("payment_alerts")
        .update({ status: "dismissed" })
        .eq("clinic_id", clinicId as string)
        .in("status", ["pending", "sent"]);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payment-alerts"] }),
  });

  const settingsQuery = useQuery({
    queryKey: ["payment-alert-settings", clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_alert_settings")
        .select("*")
        .eq("clinic_id", clinicId as string)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as PaymentAlertSettings | null;
    },
    enabled: !!clinicId,
  });

  const updateSettings = useMutation({
    mutationFn: async (settings: Partial<PaymentAlertSettings>) => {
      const existing = settingsQuery.data;
      if (existing) {
        const { error } = await supabase
          .from("payment_alert_settings")
          .update(settings)
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("payment_alert_settings")
          .insert({ clinic_id: clinicId as string, ...settings });
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payment-alert-settings"] }),
  });

  return {
    alerts: alertsQuery.data ?? [],
    alertCount,
    alertsLoading: alertsQuery.isLoading,
    dismissAlert,
    markRead,
    dismissAll,
    settings: settingsQuery.data,
    settingsLoading: settingsQuery.isLoading,
    updateSettings,
  };
}
