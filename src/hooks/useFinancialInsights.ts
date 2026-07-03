import { useMemo } from "react";
import { generateInsights, type FinancialInsight } from "@/utils/financialInsights";
import type { FinancialMetrics } from "@/hooks/useFinancial";
import type { FinancialGoal } from "@/types/clinic";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";

interface UseFinancialInsightsParams {
  metrics?: FinancialMetrics;
  monthlyEvolution: { month: string; entradas: number; saidas: number; faturamento: number }[];
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
  currentGoal?: FinancialGoal;
  dateFrom: string;
  dateTo: string;
}

export function useFinancialInsights(params: UseFinancialInsightsParams) {
  const { metrics, monthlyEvolution, categoryBreakdown, currentGoal, dateFrom, dateTo } = params;
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  // Fetch previous period category breakdown for comparison
  const prevCategoryQuery = useQuery({
    queryKey: ["financial-prev-categories", clinicId, dateFrom, dateTo],
    queryFn: async () => {
      if (!clinicId) return { receitas: [], despesas: [] };
      const prevMonth = subMonths(new Date(dateFrom), 1);
      const from = format(startOfMonth(prevMonth), "yyyy-MM-dd");
      const to = format(endOfMonth(prevMonth), "yyyy-MM-dd");

      const { data, error } = await supabase
        .from("financial_transactions")
        .select("type, category, amount")
        .eq("clinic_id", clinicId)
        .gte("date", from)
        .lte("date", to);
      if (error) throw error;

      const groupBy = (items: typeof data, type: string) => {
        const map: Record<string, number> = {};
        (items || []).filter((t) => t.type === type).forEach((t) => {
          const cat = t.category || "Outros";
          map[cat] = (map[cat] || 0) + Number(t.amount);
        });
        return Object.entries(map).map(([name, value]) => ({ name, value }));
      };

      return { receitas: groupBy(data, "receita"), despesas: groupBy(data, "despesa") };
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  const insights = useMemo<FinancialInsight[]>(() => {
    if (!metrics) return [];
    return generateInsights({
      metrics,
      monthlyEvolution,
      categoryBreakdown,
      currentGoal,
      previousCategoryBreakdown: prevCategoryQuery.data,
    });
  }, [metrics, monthlyEvolution, categoryBreakdown, currentGoal, prevCategoryQuery.data]);

  return {
    insights,
    insightCount: insights.length,
    hasAlerts: insights.some((i) => i.type === "alert"),
  };
}
