import { useMemo } from "react";
import { startOfMonth, endOfMonth, eachDayOfInterval, format } from "date-fns";
import { useQuotes, type Quote } from "@/hooks/useQuotes";

export interface SalesMetrics {
  faturamento: number; // Σ total dos aprovados no período
  vendas: number; // qtd aprovados
  valorOrcado: number; // Σ total de todos no período
  ticketMedio: number;
}

export interface SalesDayPoint {
  label: string;
  key: string;
  orcado: number;
  aprovado: number;
}

const inRange = (iso: string, from: Date, to: Date) => {
  const d = new Date(iso);
  return d >= from && d <= to;
};

/**
 * Métricas e série de vendas derivadas de `quotes` no mês de refDate.
 * "Venda" = orçamento aprovado. Sem schema novo — tudo client-side.
 */
export const useSalesReport = (refDate: Date) => {
  const { data: quotes = [], isLoading } = useQuotes();

  const from = startOfMonth(refDate);
  const to = endOfMonth(refDate);

  const periodQuotes = useMemo(
    () => quotes.filter((q) => inRange(q.created_at, from, to)),
    [quotes, from, to],
  );
  const approved = useMemo(
    () => periodQuotes.filter((q) => q.status === "aprovado"),
    [periodQuotes],
  );

  const metrics: SalesMetrics = useMemo(() => {
    const faturamento = approved.reduce((s, q) => s + Number(q.total), 0);
    const valorOrcado = periodQuotes.reduce((s, q) => s + Number(q.total), 0);
    const vendas = approved.length;
    return {
      faturamento,
      vendas,
      valorOrcado,
      ticketMedio: vendas > 0 ? faturamento / vendas : 0,
    };
  }, [approved, periodQuotes]);

  const series: SalesDayPoint[] = useMemo(() => {
    const days = eachDayOfInterval({ start: from, end: to });
    const agg: Record<string, { orcado: number; aprovado: number }> = {};
    for (const q of periodQuotes) {
      const k = format(new Date(q.created_at), "yyyy-MM-dd");
      if (!agg[k]) agg[k] = { orcado: 0, aprovado: 0 };
      agg[k].orcado += Number(q.total);
      if (q.status === "aprovado") agg[k].aprovado += Number(q.total);
    }
    return days.map((d) => {
      const k = format(d, "yyyy-MM-dd");
      const { orcado, aprovado } = agg[k] ?? { orcado: 0, aprovado: 0 };
      return { label: format(d, "dd"), key: k, orcado, aprovado };
    });
  }, [periodQuotes, from, to]);

  return { metrics, series, approved, isLoading };
};

export type { Quote };
