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

export type AdminPeriod = "today" | "month";

export interface AdminMetrics {
  totalClinics: number;
  clinicsActive: number;
  clinicsTrialing: number;
  clinicsPastDue: number;
  clinicsCanceled: number;
  clinicsPendingPayment: number;
  newClinicsCount: number;
  newClinicsTrend: number;
}

const buildRange = (period: AdminPeriod, now: Date) => {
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

export const useAdminMetrics = (period: AdminPeriod) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<AdminMetrics>({
    queryKey: ["admin-metrics", period],
    enabled,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const empty: AdminMetrics = {
        totalClinics: 0,
        clinicsActive: 0,
        clinicsTrialing: 0,
        clinicsPastDue: 0,
        clinicsCanceled: 0,
        clinicsPendingPayment: 0,
        newClinicsCount: 0,
        newClinicsTrend: 0,
      };

      const now = new Date();
      const range = buildRange(period, now);

      const [clinicsResp, subsResp, newClinicsCurr, newClinicsPrev] =
        await Promise.all([
          supabase.from("clinics").select("id", { count: "exact", head: true }),
          supabase.from("subscriptions").select("status"),
          supabase
            .from("clinics")
            .select("*", { count: "exact", head: true })
            .gte("created_at", range.start)
            .lte("created_at", range.end),
          supabase
            .from("clinics")
            .select("*", { count: "exact", head: true })
            .gte("created_at", range.prevStart)
            .lte("created_at", range.prevEnd),
        ]);

      if (!clinicsResp || !subsResp.data) return empty;

      const totalClinics = clinicsResp.count ?? 0;

      let clinicsActive = 0;
      let clinicsTrialing = 0;
      let clinicsPastDue = 0;
      let clinicsCanceled = 0;
      let clinicsPendingPayment = 0;

      for (const sub of subsResp.data) {
        switch (sub.status) {
          case "active":
            clinicsActive++;
            break;
          case "trialing":
            clinicsTrialing++;
            break;
          case "past_due":
            clinicsPastDue++;
            break;
          case "canceled":
            clinicsCanceled++;
            break;
          case "pending_payment":
            clinicsPendingPayment++;
            break;
        }
      }

      const newClinicsCount = newClinicsCurr.count ?? 0;
      const newClinicsTrend = newClinicsCount - (newClinicsPrev.count ?? 0);

      return {
        totalClinics,
        clinicsActive,
        clinicsTrialing,
        clinicsPastDue,
        clinicsCanceled,
        clinicsPendingPayment,
        newClinicsCount,
        newClinicsTrend,
      };
    },
  });
};
