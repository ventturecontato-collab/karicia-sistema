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
} from "date-fns";
import { ptBR } from "date-fns/locale";

interface ClinicBreakdown {
  clinicId: string;
  clinicName: string;
  patients: number;
  revenue: number;
  appointmentsToday: number;
}

interface CorporateDashboardData {
  totalPatients: number;
  totalAppointmentsToday: number;
  totalRevenue: number;
  totalLeads: number;
  clinicBreakdown: ClinicBreakdown[];
  monthlyRevenue: Array<{ name: string; receita: number }>;
  isLoading: boolean;
}

export const useCorporateDashboard = (): CorporateDashboardData => {
  const { user } = useAuth();
  const now = new Date();

  const currentMonthStart = startOfMonth(now).toISOString();
  const currentMonthEnd = endOfMonth(now).toISOString();
  const todayStart = startOfDay(now).toISOString();
  const todayEnd = endOfDay(now).toISOString();

  const { data, isLoading } = useQuery({
    queryKey: ["corporate-dashboard", user?.id],
    queryFn: async () => {
      if (!user) throw new Error("User not authenticated");

      // 1. Get all accessible clinic IDs for this user
      const { data: clinicIdRows, error: clinicIdsError } = await supabase.rpc(
        "get_user_clinic_ids",
        { _user_id: user.id }
      );
      if (clinicIdsError) throw clinicIdsError;

      const clinicIds: string[] = (clinicIdRows ?? []).map(
        (row: { clinic_id: string }) => row.clinic_id
      );

      if (clinicIds.length === 0) {
        return {
          totalPatients: 0,
          totalAppointmentsToday: 0,
          totalRevenue: 0,
          totalLeads: 0,
          clinicBreakdown: [],
          monthlyRevenue: [],
        };
      }

      // 2. Fetch clinic names
      const { data: clinics, error: clinicsError } = await supabase
        .from("clinics")
        .select("id, name")
        .in("id", clinicIds);
      if (clinicsError) throw clinicsError;

      const clinicNameMap = new Map<string, string>(
        (clinics ?? []).map((c) => [c.id, c.name])
      );

      // 3. Fetch all data in parallel
      const [
        patientsResult,
        appointmentsResult,
        revenueResult,
        leadsResult,
        revenueChartResult,
      ] = await Promise.all([
        // Total patients across all clinics
        supabase
          .from("patients")
          .select("id, clinic_id")
          .in("clinic_id", clinicIds),

        // Today's appointments across all clinics
        supabase
          .from("appointments")
          .select("id, clinic_id")
          .in("clinic_id", clinicIds)
          .gte("date", todayStart)
          .lte("date", todayEnd),

        // Revenue this month across all clinics
        supabase
          .from("financial_transactions")
          .select("amount, clinic_id")
          .in("clinic_id", clinicIds)
          .eq("type", "receita")
          .gte("date", currentMonthStart)
          .lte("date", currentMonthEnd),

        // Leads this month across all clinics
        supabase
          .from("leads")
          .select("*", { count: "exact", head: true })
          .in("clinic_id", clinicIds)
          .gte("created_at", currentMonthStart)
          .lte("created_at", currentMonthEnd),

        // Revenue chart: last 6 months
        supabase
          .from("financial_transactions")
          .select("date, amount")
          .in("clinic_id", clinicIds)
          .eq("type", "receita")
          .gte("date", startOfMonth(subMonths(now, 5)).toISOString())
          .lte("date", endOfMonth(now).toISOString()),
      ]);

      if (patientsResult.error) throw patientsResult.error;
      if (appointmentsResult.error) throw appointmentsResult.error;
      if (revenueResult.error) throw revenueResult.error;
      if (leadsResult.error) throw leadsResult.error;
      if (revenueChartResult.error) throw revenueChartResult.error;

      const patients = patientsResult.data ?? [];
      const appointments = appointmentsResult.data ?? [];
      const revenueTransactions = revenueResult.data ?? [];
      const chartTransactions = revenueChartResult.data ?? [];

      // 4. Calculate totals
      const totalPatients = patients.length;
      const totalAppointmentsToday = appointments.length;
      const totalRevenue = revenueTransactions.reduce(
        (sum, t) => sum + Number(t.amount),
        0
      );
      const totalLeads = leadsResult.count ?? 0;

      // 5. Per-clinic breakdown
      const clinicBreakdown: ClinicBreakdown[] = clinicIds.map((clinicId) => {
        const clinicPatients = patients.filter(
          (p) => p.clinic_id === clinicId
        ).length;
        const clinicAppointments = appointments.filter(
          (a) => a.clinic_id === clinicId
        ).length;
        const clinicRevenue = revenueTransactions
          .filter((t) => t.clinic_id === clinicId)
          .reduce((sum, t) => sum + Number(t.amount), 0);

        return {
          clinicId,
          clinicName: clinicNameMap.get(clinicId) ?? "Clínica",
          patients: clinicPatients,
          revenue: clinicRevenue,
          appointmentsToday: clinicAppointments,
        };
      });

      // 6. Monthly revenue chart (last 6 months aggregated)
      const months = Array.from({ length: 6 }, (_, i) => {
        const d = subMonths(now, 5 - i);
        return {
          label: format(d, "MMM", { locale: ptBR }).replace(/^./, (c) =>
            c.toUpperCase()
          ),
          start: startOfMonth(d).toISOString(),
          end: endOfMonth(d).toISOString(),
        };
      });

      const monthlyRevenue = months.map((m) => {
        const receita = chartTransactions
          .filter((t) => t.date >= m.start && t.date <= m.end)
          .reduce((sum, t) => sum + Number(t.amount), 0);
        return { name: m.label, receita };
      });

      return {
        totalPatients,
        totalAppointmentsToday,
        totalRevenue,
        totalLeads,
        clinicBreakdown,
        monthlyRevenue,
      };
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  return {
    totalPatients: data?.totalPatients ?? 0,
    totalAppointmentsToday: data?.totalAppointmentsToday ?? 0,
    totalRevenue: data?.totalRevenue ?? 0,
    totalLeads: data?.totalLeads ?? 0,
    clinicBreakdown: data?.clinicBreakdown ?? [],
    monthlyRevenue: data?.monthlyRevenue ?? [],
    isLoading,
  };
};
