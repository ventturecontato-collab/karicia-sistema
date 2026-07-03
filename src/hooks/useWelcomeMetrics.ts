import { useQuery } from "@tanstack/react-query";
import {
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  subDays,
  subMonths,
} from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type WelcomePeriod = "today" | "month";

export interface WelcomeMetrics {
  consultasCount: number;
  consultasTrend: number;
  leadsNewCount: number;
  leadsNewTrend: number;
  leadsConvertedCount: number;
  conversionRate: number;
  conversionTrend: number;
  responseTimeMin: number | null;
  responseTimeTrend: number | null;
  responseTimeSampleSize: number;
}

interface PeriodRange {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
}

const buildRange = (period: WelcomePeriod, now: Date): PeriodRange => {
  if (period === "today") {
    return {
      start: startOfDay(now).toISOString(),
      end: endOfDay(now).toISOString(),
      prevStart: startOfDay(subDays(now, 1)).toISOString(),
      prevEnd: endOfDay(subDays(now, 1)).toISOString(),
    };
  }
  return {
    start: startOfMonth(now).toISOString(),
    end: endOfMonth(now).toISOString(),
    prevStart: startOfMonth(subMonths(now, 1)).toISOString(),
    prevEnd: endOfMonth(subMonths(now, 1)).toISOString(),
  };
};

const ratio = (numerator: number, denominator: number) =>
  denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 0;

const LEADS_HARD_LIMIT = 1000;

interface PeriodLeadIds {
  byPatient: string[];
  byStage: string[];
}

const computeAvgResponseTime = (
  leads: Array<{ id: string; created_at: string }>,
  firstOutboundByLead: Map<string, string>,
): { avg: number | null; sampleSize: number } => {
  const diffs: number[] = [];
  for (const lead of leads) {
    const first = firstOutboundByLead.get(lead.id);
    if (!first) continue;
    const diff =
      (new Date(first).getTime() - new Date(lead.created_at).getTime()) / 60000;
    if (!Number.isFinite(diff) || diff < 0) continue;
    diffs.push(diff);
  }
  if (diffs.length === 0) return { avg: null, sampleSize: 0 };
  const sum = diffs.reduce((s, d) => s + d, 0);
  return { avg: sum / diffs.length, sampleSize: diffs.length };
};

export const useWelcomeMetrics = (period: WelcomePeriod) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery<WelcomeMetrics>({
    queryKey: ["welcome-metrics", clinicId, period],
    queryFn: async () => {
      const empty: WelcomeMetrics = {
        consultasCount: 0,
        consultasTrend: 0,
        leadsNewCount: 0,
        leadsNewTrend: 0,
        leadsConvertedCount: 0,
        conversionRate: 0,
        conversionTrend: 0,
        responseTimeMin: null,
        responseTimeTrend: null,
        responseTimeSampleSize: 0,
      };
      if (!clinicId) return empty;

      const now = new Date();
      const range = buildRange(period, now);

      // Round 1: stages convertidos + counts em paralelo + IDs dos leads convertidos
      // (por patient_id e por stage) em ambos os periodos.
      // Stage names sao buscados primeiro para podermos compor o filtro .in("stage", ...)
      const stagesResp = await supabase
        .from("pipeline_stages")
        .select("name")
        .eq("clinic_id", clinicId)
        .eq("stage_type", "converted");
      const convertedStageNames = (stagesResp.data || [])
        .map((r: { name: string | null }) => r.name)
        .filter((n): n is string => typeof n === "string" && n.length > 0);
      const hasConvertedStages = convertedStageNames.length > 0;

      const buildLeadsByStageQuery = (start: string, end: string) =>
        hasConvertedStages
          ? supabase
              .from("leads")
              .select("id")
              .eq("clinic_id", clinicId)
              .gte("created_at", start)
              .lte("created_at", end)
              .in("stage", convertedStageNames)
          : Promise.resolve({ data: [] as Array<{ id: string }>, error: null });

      const [
        consultasCurr,
        consultasPrev,
        leadsNewCurr,
        leadsNewPrev,
        leadsByPatientCurr,
        leadsByPatientPrev,
        leadsByStageCurr,
        leadsByStagePrev,
        leadsForResponseCurr,
        leadsForResponsePrev,
      ] = await Promise.all([
        supabase
          .from("consultations")
          .select("id, appointments!inner(date)", { count: "exact", head: true })
          .eq("clinic_id", clinicId)
          .gte("appointments.date", range.start)
          .lte("appointments.date", range.end),
        supabase
          .from("consultations")
          .select("id, appointments!inner(date)", { count: "exact", head: true })
          .eq("clinic_id", clinicId)
          .gte("appointments.date", range.prevStart)
          .lte("appointments.date", range.prevEnd),
        supabase
          .from("leads")
          .select("*", { count: "exact", head: true })
          .eq("clinic_id", clinicId)
          .gte("created_at", range.start)
          .lte("created_at", range.end),
        supabase
          .from("leads")
          .select("*", { count: "exact", head: true })
          .eq("clinic_id", clinicId)
          .gte("created_at", range.prevStart)
          .lte("created_at", range.prevEnd),
        supabase
          .from("leads")
          .select("id")
          .eq("clinic_id", clinicId)
          .gte("created_at", range.start)
          .lte("created_at", range.end)
          .not("converted_patient_id", "is", null),
        supabase
          .from("leads")
          .select("id")
          .eq("clinic_id", clinicId)
          .gte("created_at", range.prevStart)
          .lte("created_at", range.prevEnd)
          .not("converted_patient_id", "is", null),
        buildLeadsByStageQuery(range.start, range.end),
        buildLeadsByStageQuery(range.prevStart, range.prevEnd),
        supabase
          .from("leads")
          .select("id, created_at")
          .eq("clinic_id", clinicId)
          .gte("created_at", range.start)
          .lte("created_at", range.end)
          .order("created_at", { ascending: false })
          .limit(LEADS_HARD_LIMIT),
        supabase
          .from("leads")
          .select("id, created_at")
          .eq("clinic_id", clinicId)
          .gte("created_at", range.prevStart)
          .lte("created_at", range.prevEnd)
          .order("created_at", { ascending: false })
          .limit(LEADS_HARD_LIMIT),
      ]);

      const collectIds = (resp: { data: Array<{ id: string }> | null }) =>
        (resp.data || []).map((r) => r.id);

      const currConvertedIds: PeriodLeadIds = {
        byPatient: collectIds(leadsByPatientCurr),
        byStage: collectIds(leadsByStageCurr),
      };
      const prevConvertedIds: PeriodLeadIds = {
        byPatient: collectIds(leadsByPatientPrev),
        byStage: collectIds(leadsByStagePrev),
      };

      const leadsConvertedCount = new Set([
        ...currConvertedIds.byPatient,
        ...currConvertedIds.byStage,
      ]).size;
      const leadsConvertedPrevCount = new Set([
        ...prevConvertedIds.byPatient,
        ...prevConvertedIds.byStage,
      ]).size;

      const currLeads = leadsForResponseCurr.data || [];
      const prevLeads = leadsForResponsePrev.data || [];
      const allLeadIds = [
        ...currLeads.map((l) => l.id),
        ...prevLeads.map((l) => l.id),
      ];

      // Round 2: primeiras outbounds para todos os leads relevantes (curr + prev)
      const firstOutboundByLead = new Map<string, string>();
      if (allLeadIds.length > 0) {
        const msgsResp = await supabase
          .from("lead_messages")
          .select("lead_id, created_at")
          .in("lead_id", allLeadIds)
          .eq("direction", "outbound")
          .order("created_at", { ascending: true });

        for (const m of msgsResp.data || []) {
          if (!firstOutboundByLead.has(m.lead_id)) {
            firstOutboundByLead.set(m.lead_id, m.created_at);
          }
        }
      }

      const currResp = computeAvgResponseTime(currLeads, firstOutboundByLead);
      const prevResp = computeAvgResponseTime(prevLeads, firstOutboundByLead);

      // Trend: negativo = melhor (respondeu mais rapido)
      const responseTimeTrend =
        currResp.avg !== null && prevResp.avg !== null
          ? Math.round((currResp.avg - prevResp.avg) * 10) / 10
          : null;

      const consultasCount = consultasCurr.count ?? 0;
      const consultasTrend = consultasCount - (consultasPrev.count ?? 0);

      const leadsNewCount = leadsNewCurr.count ?? 0;
      const leadsNewPrevCount = leadsNewPrev.count ?? 0;
      const leadsNewTrend = leadsNewCount - leadsNewPrevCount;

      const conversionRate = ratio(leadsConvertedCount, leadsNewCount);
      const conversionRatePrev = ratio(
        leadsConvertedPrevCount,
        leadsNewPrevCount,
      );
      const conversionTrend =
        Math.round((conversionRate - conversionRatePrev) * 10) / 10;

      return {
        consultasCount,
        consultasTrend,
        leadsNewCount,
        leadsNewTrend,
        leadsConvertedCount,
        conversionRate,
        conversionTrend,
        responseTimeMin: currResp.avg,
        responseTimeTrend,
        responseTimeSampleSize: currResp.sampleSize,
      };
    },
    enabled: !!clinicId,
    staleTime: 60 * 1000,
  });
};
