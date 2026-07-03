import { useQuery } from "@tanstack/react-query";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
} from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import type { PeriodValue } from "@/components/shared/types";

export interface StatusCount {
  status: string;
  count: number;
}
export interface ProfessionalCount {
  professional_id: string;
  professional_name: string;
  count: number;
}
export interface SlotCount {
  dow: number; // 0=domingo..6=sábado
  hour: number; // 0..23
  count: number;
}

export interface DashboardReports {
  statusCounts: StatusCount[];
  byProfessional: ProfessionalCount[];
  /** Chegada de novos leads (1ª mensagem inbound) por dia/hora. */
  leadArrivals: SlotCount[];
}

/** Converte o período (Diária/Semanal/Mensal/Anual) num range [start, end]. */
export function buildPeriodRange(
  period: PeriodValue,
  weekStartsOn: 0 | 1 = 1,
  now: Date = new Date(),
): { start: Date; end: Date } {
  switch (period) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "week":
      return {
        start: startOfWeek(now, { weekStartsOn }),
        end: endOfWeek(now, { weekStartsOn }),
      };
    case "year":
      return { start: startOfYear(now), end: endOfYear(now) };
    case "month":
    default:
      return { start: startOfMonth(now), end: endOfMonth(now) };
  }
}

/**
 * Relatórios do dashboard (Fase 2): status dos agendamentos, agendamentos por
 * profissional e dias/horários movimentados — agregados server-side via RPCs
 * guardadas, no período escolhido.
 */
export const useDashboardReports = (period: PeriodValue) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { data: agendaSettings } = useAgendaSettings();
  const weekStartsOn = agendaSettings?.weekStartsOn ?? 1;

  return useQuery({
    queryKey: ["dashboard-reports", clinicId, period, weekStartsOn],
    queryFn: async (): Promise<DashboardReports> => {
      const empty: DashboardReports = { statusCounts: [], byProfessional: [], leadArrivals: [] };
      if (!clinicId) return empty;

      const { start, end } = buildPeriodRange(period, weekStartsOn);
      const args = {
        p_clinic_id: clinicId,
        p_start: start.toISOString(),
        p_end: end.toISOString(),
      };

      // RPCs novos ainda não estão nos tipos gerados do Supabase — cast pontual
      // (mesmo padrão de useLeadMetrics.ts).
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sb = supabase as any;
      const [statusRes, profRes, arrivalRes] = await Promise.all([
        sb.rpc("get_appointments_status_counts", args),
        sb.rpc("get_appointments_by_professional", args),
        sb.rpc("get_leads_arrival_slots", args),
      ]);

      if (statusRes.error) throw statusRes.error;
      if (profRes.error) throw profRes.error;
      if (arrivalRes.error) throw arrivalRes.error;

      const toNum = (v: unknown) => Number(v ?? 0);
      return {
        statusCounts: (statusRes.data ?? []).map((r: { status: string; count: number }) => ({
          status: r.status,
          count: toNum(r.count),
        })),
        byProfessional: (profRes.data ?? []).map(
          (r: { professional_id: string; professional_name: string; count: number }) => ({
            professional_id: r.professional_id,
            professional_name: r.professional_name,
            count: toNum(r.count),
          }),
        ),
        leadArrivals: (arrivalRes.data ?? []).map((r: { dow: number; hour: number; count: number }) => ({
          dow: toNum(r.dow),
          hour: toNum(r.hour),
          count: toNum(r.count),
        })),
      };
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });
};
