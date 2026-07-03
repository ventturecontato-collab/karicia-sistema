import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  subMonths,
  format,
  subDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";

export const useDashboard = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const now = new Date();

  const currentMonthStart = startOfMonth(now).toISOString();
  const currentMonthEnd = endOfMonth(now).toISOString();
  const prevMonthStart = startOfMonth(subMonths(now, 1)).toISOString();
  const prevMonthEnd = endOfMonth(subMonths(now, 1)).toISOString();
  const todayStart = startOfDay(now).toISOString();
  const todayEnd = endOfDay(now).toISOString();
  const yesterdayStart = startOfDay(subDays(now, 1)).toISOString();
  const yesterdayEnd = endOfDay(subDays(now, 1)).toISOString();

  const staleTime = 5 * 60 * 1000;

  // Combined stats query — fetches all 4 stat cards in parallel (8 requests → 1 useQuery with Promise.all)
  const statsQuery = useQuery({
    queryKey: ["dashboard-stats", clinicId],
    queryFn: async () => {
      if (!clinicId) return {
        patientStats: { count: 0, trend: "+0%" },
        appointmentStats: { count: 0, trend: "+0" },
        revenueStats: { amount: 0, trend: "+0%" },
        leadsStats: { count: 0, trend: "+0%" },
      };

      const [
        patientsTotal, patientsPrev,
        apptsToday, apptsYesterday,
        revenueCurrent, revenuePrev,
        leadsCurrent, leadsPrev,
      ] = await Promise.all([
        supabase.from("patients").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId),
        supabase.from("patients").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).lte("created_at", prevMonthEnd),
        supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("date", todayStart).lte("date", todayEnd),
        supabase.from("appointments").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("date", yesterdayStart).lte("date", yesterdayEnd),
        supabase.from("financial_transactions").select("amount").eq("clinic_id", clinicId).eq("type", "receita").gte("date", currentMonthStart).lte("date", currentMonthEnd),
        supabase.from("financial_transactions").select("amount").eq("clinic_id", clinicId).eq("type", "receita").gte("date", prevMonthStart).lte("date", prevMonthEnd),
        supabase.from("leads").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("created_at", currentMonthStart).lte("created_at", currentMonthEnd),
        supabase.from("leads").select("*", { count: "exact", head: true }).eq("clinic_id", clinicId).gte("created_at", prevMonthStart).lte("created_at", prevMonthEnd),
      ]);

      // Patient stats
      const ptTotal = patientsTotal.count ?? 0;
      const ptPrev = patientsPrev.count ?? 0;
      const ptDiff = ptTotal - ptPrev;
      const ptPct = ptPrev ? Math.round((ptDiff / ptPrev) * 100) : 0;

      // Appointment stats
      const apptCount = apptsToday.count ?? 0;
      const apptDiff = apptCount - (apptsYesterday.count ?? 0);

      // Revenue stats
      const revCurrent = (revenueCurrent.data || []).reduce((s: number, t: { amount: number }) => s + Number(t.amount), 0);
      const revPrev = (revenuePrev.data || []).reduce((s: number, t: { amount: number }) => s + Number(t.amount), 0);
      const revPct = revPrev ? Math.round(((revCurrent - revPrev) / revPrev) * 100) : 0;

      // Lead stats
      const leadsCount = leadsCurrent.count ?? 0;
      const leadsDiff = leadsCount - (leadsPrev.count ?? 0);
      const leadsPct = (leadsPrev.count ?? 0) ? Math.round((leadsDiff / (leadsPrev.count ?? 1)) * 100) : 0;

      return {
        patientStats: { count: ptTotal, trend: `${ptPct >= 0 ? "+" : ""}${ptPct}%` },
        appointmentStats: { count: apptCount, trend: `${apptDiff >= 0 ? "+" : ""}${apptDiff}` },
        revenueStats: { amount: revCurrent, trend: `${revPct >= 0 ? "+" : ""}${revPct}%` },
        leadsStats: { count: leadsCount, trend: `${leadsPct >= 0 ? "+" : ""}${leadsPct}%` },
      };
    },
    enabled: !!clinicId,
    staleTime,
  });

  // 5. Bar chart - last 6 months (single query for each table)
  const monthlyChartData = useQuery({
    queryKey: ["dashboard-monthly-chart", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const months = Array.from({ length: 6 }, (_, i) => {
        const d = subMonths(now, 5 - i);
        return {
          label: format(d, "MMM", { locale: ptBR }).replace(/^./, (c) => c.toUpperCase()),
          start: startOfMonth(d).toISOString(),
          end: endOfMonth(d).toISOString(),
        };
      });

      const { data: appointments, error: e1 } = await supabase
        .from("appointments")
        .select("date")
        .eq("clinic_id", clinicId)
        .gte("date", months[0].start)
        .lte("date", months[5].end);
      if (e1) throw e1;

      const { data: transactions, error: e2 } = await supabase
        .from("financial_transactions")
        .select("date, amount")
        .eq("clinic_id", clinicId)
        .eq("type", "receita")
        .gte("date", months[0].start)
        .lte("date", months[5].end);
      if (e2) throw e2;

      return months.map((m) => {
        const consultas = (appointments || []).filter(
          (a) => a.date >= m.start && a.date <= m.end
        ).length;
        const receita = (transactions || [])
          .filter((t) => t.date >= m.start && t.date <= m.end)
          .reduce((s, t) => s + Number(t.amount), 0);
        return { name: m.label, consultas, receita };
      });
    },
    enabled: !!clinicId,
    staleTime,
  });

  // 6. Pie chart - status distribution this month
  const statusChartData = useQuery({
    queryKey: ["dashboard-status-chart", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("appointments")
        .select("status")
        .eq("clinic_id", clinicId)
        .gte("date", currentMonthStart)
        .lte("date", currentMonthEnd);
      if (error) throw error;

      const statusMap: Record<string, { label: string; color: string }> = {
        confirmado: { label: "Confirmadas", color: "hsl(152, 60%, 42%)" },
        pendente: { label: "Pendentes", color: "hsl(38, 92%, 50%)" },
        cancelado: { label: "Canceladas", color: "hsl(0, 72%, 51%)" },
      };

      const counts: Record<string, number> = {};
      (data || []).forEach((a) => {
        const key = a.status?.toLowerCase() ?? "pendente";
        counts[key] = (counts[key] || 0) + 1;
      });

      return Object.entries(statusMap).map(([key, { label, color }]) => ({
        name: label,
        value: counts[key] || 0,
        color,
      }));
    },
    enabled: !!clinicId,
    staleTime,
  });

  // 7. Upcoming appointments
  const upcomingAppointments = useQuery({
    queryKey: ["dashboard-upcoming", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("appointments")
        .select("id, date, type, status, appointment_type, patients(full_name)")
        .eq("clinic_id", clinicId)
        .gte("date", todayStart)
        .neq("status", "cancelado")
        .order("date", { ascending: true })
        .limit(5);
      if (error) throw error;

      return (data || []).map((a) => ({
        id: a.id,
        time: format(new Date(a.date), "HH:mm"),
        patient: (a.patients as unknown as { full_name: string } | null)?.full_name ?? "Paciente",
        type: a.appointment_type || a.type || "Consulta",
        status: a.status,
      }));
    },
    enabled: !!clinicId,
    staleTime,
  });

  // 8. Pending recalls count
  const recallStats = useQuery({
    queryKey: ["dashboard-recalls", clinicId],
    queryFn: async () => {
      if (!clinicId) return { pending: 0, overdue: 0 };
      const today = format(new Date(), "yyyy-MM-dd");

      const { count: pendingCount } = await supabase.from("patient_recalls")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .eq("status", "pendente")
        .gte("due_date", today);

      const { count: overdueCount } = await supabase.from("patient_recalls")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", clinicId)
        .in("status", ["pendente", "atrasado"])
        .lt("due_date", today);

      return { pending: pendingCount || 0, overdue: overdueCount || 0 };
    },
    enabled: !!clinicId,
    staleTime,
  });

  const isLoading =
    statsQuery.isLoading ||
    monthlyChartData.isLoading ||
    statusChartData.isLoading ||
    upcomingAppointments.isLoading;

  const isError =
    statsQuery.isError ||
    monthlyChartData.isError ||
    statusChartData.isError ||
    upcomingAppointments.isError;

  const stats = statsQuery.data;

  return {
    patientStats: stats?.patientStats ?? { count: 0, trend: "+0%" },
    appointmentStats: stats?.appointmentStats ?? { count: 0, trend: "+0" },
    revenueStats: stats?.revenueStats ?? { amount: 0, trend: "+0%" },
    leadsStats: stats?.leadsStats ?? { count: 0, trend: "+0%" },
    recallStats: recallStats.data ?? { pending: 0, overdue: 0 },
    monthlyChartData: monthlyChartData.data ?? [],
    statusChartData: statusChartData.data ?? [],
    upcomingAppointments: upcomingAppointments.data ?? [],
    isLoading,
    isError,
  };
};
