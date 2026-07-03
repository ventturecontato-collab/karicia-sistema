import { differenceInDays } from "date-fns";
import { formatCurrency } from "@/utils/formatters";
import type { FinancialMetrics } from "@/hooks/useFinancial";
import type { FinancialGoal } from "@/types/clinic";

export interface FinancialInsight {
  id: string;
  type: "positive" | "warning" | "alert";
  title: string;
  description: string;
  metric?: string;
  category?: string;
}

interface InsightParams {
  metrics: FinancialMetrics;
  monthlyEvolution: { month: string; entradas: number; saidas: number; faturamento: number }[];
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
  currentGoal?: FinancialGoal;
  previousCategoryBreakdown?: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
}

const priorityOrder: Record<FinancialInsight["type"], number> = { alert: 0, warning: 1, positive: 2 };

export function generateInsights(params: InsightParams): FinancialInsight[] {
  const { metrics, monthlyEvolution, categoryBreakdown, currentGoal, previousCategoryBreakdown } = params;
  const insights: FinancialInsight[] = [];

  // 1. Goal projection
  if (currentGoal && currentGoal.target_amount > 0) {
    const today = new Date();
    const start = new Date(currentGoal.period_start);
    const end = new Date(currentGoal.period_end);
    const totalDays = differenceInDays(end, start) + 1;
    const elapsed = Math.max(differenceInDays(today, start) + 1, 1);
    const dailyAvg = metrics.totalEntries / elapsed;
    const projection = dailyAvg * totalDays;
    const percent = (projection / currentGoal.target_amount) * 100;
    const diff = currentGoal.target_amount - projection;

    if (percent >= 100) {
      insights.push({
        id: "goal-above",
        type: "positive",
        title: "Você está acima da meta!",
        description: `Projeção de ${formatCurrency(projection)} (${percent.toFixed(0)}%). Mantenha o ritmo.`,
        metric: `${percent.toFixed(0)}%`,
      });
    } else if (percent >= 80) {
      insights.push({
        id: "goal-warning",
        type: "warning",
        title: "Atenção com a meta",
        description: `Você está ${formatCurrency(diff)} abaixo do esperado para atingir a meta de ${formatCurrency(currentGoal.target_amount)}.`,
        metric: formatCurrency(diff),
      });
    } else {
      insights.push({
        id: "goal-alert",
        type: "alert",
        title: "Meta pode não ser atingida",
        description: `Projeção indica ${percent.toFixed(0)}% da meta. Faltam ${formatCurrency(diff)}.`,
        metric: formatCurrency(diff),
      });
    }

    // Recommendation: above 120%
    if (percent > 120) {
      insights.push({
        id: "goal-increase",
        type: "positive",
        title: "Ótimo desempenho!",
        description: "Considere aumentar a meta do próximo período.",
      });
    }
  }

  // 2. Best revenue category
  if (categoryBreakdown.receitas.length > 0) {
    const sorted = [...categoryBreakdown.receitas].sort((a, b) => b.value - a.value);
    const best = sorted[0];
    let desc = `${best.name} é a maior fonte de receita com ${formatCurrency(best.value)}.`;

    if (previousCategoryBreakdown?.receitas) {
      const prev = previousCategoryBreakdown.receitas.find((c) => c.name === best.name);
      if (prev && prev.value > 0) {
        const change = ((best.value - prev.value) / prev.value) * 100;
        desc = `${best.name} lidera com ${formatCurrency(best.value)} (${change > 0 ? "+" : ""}${change.toFixed(0)}% vs período anterior).`;
      }
    }

    insights.push({
      id: "best-category",
      type: "positive",
      title: `Melhor categoria: ${best.name}`,
      description: desc,
      metric: formatCurrency(best.value),
      category: best.name,
    });
  }

  // 3. Expense anomaly (compare with previous period)
  if (previousCategoryBreakdown?.despesas && categoryBreakdown.despesas.length > 0) {
    for (const current of categoryBreakdown.despesas) {
      const prev = previousCategoryBreakdown.despesas.find((c) => c.name === current.name);
      if (prev && prev.value > 0) {
        const change = ((current.value - prev.value) / prev.value) * 100;
        if (change > 30) {
          insights.push({
            id: `expense-anomaly-${current.name}`,
            type: "alert",
            title: `Gastos com ${current.name} dispararam`,
            description: `Aumentaram ${change.toFixed(0)}% em relação ao período anterior (${formatCurrency(prev.value)} → ${formatCurrency(current.value)}).`,
            metric: `+${change.toFixed(0)}%`,
            category: current.name,
          });
        }
      }
    }
  }

  // 4. Revenue variation
  if (metrics.revenueChange <= -20) {
    insights.push({
      id: "revenue-drop",
      type: "alert",
      title: "Queda brusca em receitas",
      description: `${metrics.revenueChange.toFixed(1)}% abaixo do período anterior.`,
      metric: `${metrics.revenueChange.toFixed(1)}%`,
    });
  } else if (metrics.revenueChange >= 20) {
    insights.push({
      id: "revenue-growth",
      type: "positive",
      title: "Receitas em alta!",
      description: `Cresceram ${metrics.revenueChange.toFixed(1)}% em relação ao período anterior.`,
      metric: `+${metrics.revenueChange.toFixed(1)}%`,
    });
  }

  // 5. Average ticket comparison with historical
  if (monthlyEvolution.length >= 3) {
    const previous = monthlyEvolution.slice(0, -1);
    const prevEntries = previous.map((m) => m.entradas);
    const avgPrevEntries = prevEntries.reduce((s, v) => s + v, 0) / prevEntries.length;
    // Compare current month revenue vs average of previous months as performance proxy
    if (avgPrevEntries > 0) {
      const currentMonthRevenue = monthlyEvolution[monthlyEvolution.length - 1]?.entradas ?? 0;
      const ticketChange = currentMonthRevenue > 0
        ? ((currentMonthRevenue - avgPrevEntries) / avgPrevEntries) * 100
        : 0;
      if (ticketChange > 10) {
        insights.push({
          id: "ticket-up",
          type: "positive",
          title: "Receita acima da média histórica",
          description: `Este mês está ${ticketChange.toFixed(0)}% acima da média dos últimos meses.`,
          metric: `+${ticketChange.toFixed(0)}%`,
        });
      } else if (ticketChange < -10) {
        insights.push({
          id: "ticket-down",
          type: "warning",
          title: "Receita abaixo da média histórica",
          description: `Este mês está ${Math.abs(ticketChange).toFixed(0)}% abaixo da média dos últimos meses.`,
          metric: `-${Math.abs(ticketChange).toFixed(0)}%`,
        });
      }
    }
  }

  // 6. Recommendations
  // Expenses > 60% of revenue
  if (metrics.totalEntries > 0) {
    const expenseRatio = (metrics.totalExits / metrics.totalEntries) * 100;
    if (expenseRatio > 60) {
      insights.push({
        id: "expense-ratio",
        type: "warning",
        title: "Despesas elevadas",
        description: `Considere revisar gastos — despesas representam ${expenseRatio.toFixed(0)}% das receitas.`,
        metric: `${expenseRatio.toFixed(0)}%`,
      });
    }
  }

  // Revenue concentration > 70%
  if (categoryBreakdown.receitas.length > 1) {
    const total = categoryBreakdown.receitas.reduce((s, c) => s + c.value, 0);
    if (total > 0) {
      const sorted = [...categoryBreakdown.receitas].sort((a, b) => b.value - a.value);
      const topPercent = (sorted[0].value / total) * 100;
      if (topPercent > 70) {
        insights.push({
          id: "revenue-concentration",
          type: "warning",
          title: "Receita concentrada",
          description: `Diversifique fontes de receita — ${topPercent.toFixed(0)}% vem de ${sorted[0].name}.`,
          metric: `${topPercent.toFixed(0)}%`,
          category: sorted[0].name,
        });
      }
    }
  }

  // Sort by priority
  insights.sort((a, b) => priorityOrder[a.type] - priorityOrder[b.type]);

  return insights;
}
