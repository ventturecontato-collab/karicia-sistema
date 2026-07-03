import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  subMonths,
  subDays,
  format,
  differenceInDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";

export type Period = "7d" | "30d" | "3m" | "6m" | "12m";

interface ClinicBreakdown {
  clinicId: string;
  clinicName: string;
  revenue: number;
  expenses: number;
  patients: number;
  appointments: number;
}

interface GoalData {
  target: number;
  current: number;
  progress: number;
}

export interface ExecutiveDashboardData {
  revenue: number;
  expenses: number;
  netProfit: number;
  profitMargin: number;
  avgTicket: number;
  revenueChange: number;

  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  cancellationRate: number;
  newPatients: number;
  newPatientGrowth: number;

  totalLeads: number;
  convertedLeads: number;
  conversionRate: number;

  monthlyEvolution: { month: string; receita: number; despesa: number }[];
  revenueByCategory: { name: string; value: number }[];
  expenseByCategory: { name: string; value: number }[];
  appointmentsByStatus: { name: string; value: number; color: string }[];
  leadsByStage: { stage: string; count: number }[];

  clinicBreakdown: ClinicBreakdown[];
  currentGoal: GoalData | null;
  isLoading: boolean;
}

function getPeriodRange(period: Period): { start: string; end: string; prevStart: string; prevEnd: string; chartMonths: number } {
  const now = new Date();
  const end = endOfDay(now).toISOString();
  let start: Date;
  let prevStart: Date;
  let prevEnd: Date;
  let chartMonths = 6;

  switch (period) {
    case "7d":
      start = startOfDay(subDays(now, 6));
      prevEnd = startOfDay(subDays(now, 7));
      prevStart = startOfDay(subDays(now, 13));
      break;
    case "30d":
      start = startOfDay(subDays(now, 29));
      prevEnd = startOfDay(subDays(now, 30));
      prevStart = startOfDay(subDays(now, 59));
      break;
    case "3m":
      start = startOfMonth(subMonths(now, 2));
      prevEnd = endOfMonth(subMonths(now, 3));
      prevStart = startOfMonth(subMonths(now, 5));
      chartMonths = 6;
      break;
    case "6m":
      start = startOfMonth(subMonths(now, 5));
      prevEnd = endOfMonth(subMonths(now, 6));
      prevStart = startOfMonth(subMonths(now, 11));
      chartMonths = 6;
      break;
    case "12m":
      start = startOfMonth(subMonths(now, 11));
      prevEnd = endOfMonth(subMonths(now, 12));
      prevStart = startOfMonth(subMonths(now, 23));
      chartMonths = 12;
      break;
  }

  return {
    start: start.toISOString(),
    end,
    prevStart: prevStart.toISOString(),
    prevEnd: endOfDay(prevEnd).toISOString(),
    chartMonths,
  };
}

const EMPTY: ExecutiveDashboardData = {
  revenue: 0, expenses: 0, netProfit: 0, profitMargin: 0, avgTicket: 0, revenueChange: 0,
  totalAppointments: 0, completedAppointments: 0, cancelledAppointments: 0, cancellationRate: 0,
  newPatients: 0, newPatientGrowth: 0,
  totalLeads: 0, convertedLeads: 0, conversionRate: 0,
  monthlyEvolution: [], revenueByCategory: [], expenseByCategory: [],
  appointmentsByStatus: [], leadsByStage: [],
  clinicBreakdown: [], currentGoal: null, isLoading: true,
};

export function useExecutiveDashboard(period: Period = "30d"): ExecutiveDashboardData {
  const { user } = useAuth();
  const { start, end, prevStart, prevEnd, chartMonths } = getPeriodRange(period);
  const now = new Date();

  const { data, isLoading } = useQuery({
    queryKey: ["executive-dashboard", user?.id, period],
    queryFn: async () => {
      if (!user) throw new Error("Not authenticated");

      // 1. Get accessible clinic IDs
      const { data: clinicIdRows, error: cidErr } = await supabase.rpc("get_user_clinic_ids", { _user_id: user.id });
      if (cidErr) throw cidErr;
      const clinicIds: string[] = Array.isArray(clinicIdRows)
        ? clinicIdRows.map((r: any) => typeof r === "string" ? r : r.clinic_id ?? r)
        : [];
      if (clinicIds.length === 0) return null;

      // 2. Clinic names
      const { data: clinics } = await supabase.from("clinics").select("id, name").in("id", clinicIds);
      const clinicMap = new Map((clinics ?? []).map((c) => [c.id, c.name]));

      // 3. Parallel queries
      const [
        revenueRes, expenseRes, prevRevenueRes,
        appointmentsRes, newPatientsRes, prevPatientsRes,
        leadsRes, chartRes, goalRes,
      ] = await Promise.all([
        // Revenue in period
        supabase.from("financial_transactions").select("amount, category, clinic_id").in("clinic_id", clinicIds).eq("type", "receita").gte("date", start).lte("date", end),
        // Expenses in period
        supabase.from("financial_transactions").select("amount, category, clinic_id").in("clinic_id", clinicIds).eq("type", "despesa").gte("date", start).lte("date", end),
        // Previous period revenue
        supabase.from("financial_transactions").select("amount").in("clinic_id", clinicIds).eq("type", "receita").gte("date", prevStart).lte("date", prevEnd),
        // Appointments in period
        supabase.from("appointments").select("id, status, clinic_id").in("clinic_id", clinicIds).gte("date", start).lte("date", end),
        // New patients in period
        supabase.from("patients").select("id, clinic_id").in("clinic_id", clinicIds).gte("created_at", start).lte("created_at", end),
        // Previous period patients
        supabase.from("patients").select("id", { count: "exact", head: true }).in("clinic_id", clinicIds).gte("created_at", prevStart).lte("created_at", prevEnd),
        // Leads in period
        supabase.from("leads").select("id, stage, converted_patient_id").in("clinic_id", clinicIds).gte("created_at", start).lte("created_at", end),
        // Chart: all transactions for last N months
        supabase.from("financial_transactions").select("date, amount, type").in("clinic_id", clinicIds).gte("date", startOfMonth(subMonths(now, chartMonths - 1)).toISOString()).lte("date", endOfMonth(now).toISOString()),
        // Financial goal
        supabase.from("financial_goals").select("*").in("clinic_id", clinicIds).lte("period_start", end).gte("period_end", start).order("created_at", { ascending: false }).limit(1),
      ]);

      // Parse revenue
      const revTxs = revenueRes.data ?? [];
      const revenue = revTxs.reduce((s, t) => s + Number(t.amount), 0);
      const entryCount = revTxs.length;

      // Revenue by category
      const revCatMap: Record<string, number> = {};
      revTxs.forEach((t) => { const cat = t.category || "Outros"; revCatMap[cat] = (revCatMap[cat] || 0) + Number(t.amount); });
      const revenueByCategory = Object.entries(revCatMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

      // Revenue per clinic
      const revPerClinic: Record<string, number> = {};
      revTxs.forEach((t) => { revPerClinic[t.clinic_id] = (revPerClinic[t.clinic_id] || 0) + Number(t.amount); });

      // Parse expenses
      const expTxs = expenseRes.data ?? [];
      const expenses = expTxs.reduce((s, t) => s + Number(t.amount), 0);

      const expCatMap: Record<string, number> = {};
      expTxs.forEach((t) => { const cat = t.category || "Outros"; expCatMap[cat] = (expCatMap[cat] || 0) + Number(t.amount); });
      const expenseByCategory = Object.entries(expCatMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

      const expPerClinic: Record<string, number> = {};
      expTxs.forEach((t) => { expPerClinic[t.clinic_id] = (expPerClinic[t.clinic_id] || 0) + Number(t.amount); });

      // Previous revenue for trend
      const prevRevenue = (prevRevenueRes.data ?? []).reduce((s, t) => s + Number(t.amount), 0);
      const revenueChange = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : 0;

      // Net profit
      const netProfit = revenue - expenses;
      const profitMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
      const avgTicket = entryCount > 0 ? revenue / entryCount : 0;

      // Appointments
      const apts = appointmentsRes.data ?? [];
      const totalAppointments = apts.length;
      const completedAppointments = apts.filter((a) => ["realizada", "confirmado", "confirmada"].includes(a.status?.toLowerCase())).length;
      const cancelledAppointments = apts.filter((a) => ["cancelado", "cancelada"].includes(a.status?.toLowerCase())).length;
      const cancellationRate = totalAppointments > 0 ? (cancelledAppointments / totalAppointments) * 100 : 0;

      const aptPerClinic: Record<string, number> = {};
      apts.forEach((a) => { aptPerClinic[a.clinic_id] = (aptPerClinic[a.clinic_id] || 0) + 1; });

      // Appointment status chart
      const statusCounts: Record<string, number> = {};
      apts.forEach((a) => { const s = a.status?.toLowerCase() || "pendente"; statusCounts[s] = (statusCounts[s] || 0) + 1; });
      const statusColorMap: Record<string, { label: string; color: string }> = {
        confirmada: { label: "Confirmadas", color: "hsl(152, 60%, 42%)" },
        confirmado: { label: "Confirmadas", color: "hsl(152, 60%, 42%)" },
        realizada: { label: "Realizadas", color: "hsl(199, 89%, 48%)" },
        pendente: { label: "Pendentes", color: "hsl(38, 92%, 50%)" },
        agendada: { label: "Agendadas", color: "hsl(262, 83%, 58%)" },
        cancelada: { label: "Canceladas", color: "hsl(0, 72%, 51%)" },
        cancelado: { label: "Canceladas", color: "hsl(0, 72%, 51%)" },
      };
      const appointmentsByStatus = Object.entries(statusCounts).map(([key, value]) => ({
        name: statusColorMap[key]?.label || key,
        value,
        color: statusColorMap[key]?.color || "hsl(var(--muted-foreground))",
      }));

      // Patients
      const newPats = newPatientsRes.data ?? [];
      const newPatients = newPats.length;
      const prevPatients = prevPatientsRes.count ?? 0;
      const newPatientGrowth = prevPatients > 0 ? ((newPatients - prevPatients) / prevPatients) * 100 : 0;

      const patPerClinic: Record<string, number> = {};
      newPats.forEach((p) => { patPerClinic[p.clinic_id] = (patPerClinic[p.clinic_id] || 0) + 1; });

      // Leads
      const leads = leadsRes.data ?? [];
      const totalLeads = leads.length;
      const convertedLeads = leads.filter((l) => l.converted_patient_id != null).length;
      const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;

      const stageMap: Record<string, number> = {};
      leads.forEach((l) => { const s = l.stage || "novo"; stageMap[s] = (stageMap[s] || 0) + 1; });
      const leadsByStage = Object.entries(stageMap).map(([stage, count]) => ({ stage, count })).sort((a, b) => b.count - a.count);

      // Monthly evolution chart
      const chartTxs = chartRes.data ?? [];
      const months = Array.from({ length: chartMonths }, (_, i) => {
        const d = subMonths(now, chartMonths - 1 - i);
        return {
          label: format(d, "MMM", { locale: ptBR }).replace(/^./, (c) => c.toUpperCase()),
          start: startOfMonth(d).toISOString(),
          end: endOfMonth(d).toISOString(),
        };
      });
      const monthlyEvolution = months.map((m) => {
        const inMonth = chartTxs.filter((t) => t.date >= m.start && t.date <= m.end);
        const receita = inMonth.filter((t) => t.type === "receita").reduce((s, t) => s + Number(t.amount), 0);
        const despesa = inMonth.filter((t) => t.type === "despesa").reduce((s, t) => s + Number(t.amount), 0);
        return { month: m.label, receita, despesa };
      });

      // Goal
      let currentGoal: GoalData | null = null;
      if (goalRes.data && goalRes.data.length > 0) {
        const g = goalRes.data[0];
        const target = Number(g.target_amount);
        const current = revenue;
        currentGoal = { target, current, progress: target > 0 ? Math.min((current / target) * 100, 150) : 0 };
      }

      // Clinic breakdown
      const clinicBreakdown: ClinicBreakdown[] = clinicIds.map((id) => ({
        clinicId: id,
        clinicName: clinicMap.get(id) ?? "Clínica",
        revenue: revPerClinic[id] || 0,
        expenses: expPerClinic[id] || 0,
        patients: patPerClinic[id] || 0,
        appointments: aptPerClinic[id] || 0,
      }));

      return {
        revenue, expenses, netProfit, profitMargin, avgTicket, revenueChange,
        totalAppointments, completedAppointments, cancelledAppointments, cancellationRate,
        newPatients, newPatientGrowth,
        totalLeads, convertedLeads, conversionRate,
        monthlyEvolution, revenueByCategory, expenseByCategory, appointmentsByStatus, leadsByStage,
        clinicBreakdown, currentGoal,
      };
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  return { ...(data ?? EMPTY), isLoading };
}
