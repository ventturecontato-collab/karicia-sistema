import { useQuery } from "@tanstack/react-query";
import {
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  eachDayOfInterval,
  eachMonthOfInterval,
  format,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface CashFlowRow {
  /** Rótulo do período (dia "01" ou mês "Jan"). */
  label: string;
  /** Chave ISO para o gráfico. */
  key: string;
  openingBalance: number;
  entrada: number;
  saida: number;
  result: number; // entrada - saida
  closingBalance: number;
}

export type CashFlowMode = "daily" | "monthly";

/**
 * Fluxo de caixa diário (mês escolhido) ou mensal (ano escolhido). Agrega
 * financial_transactions por bucket e encadeia o saldo (closing → next opening).
 * Considera apenas valores realizados (status = "pago").
 */
export const useCashFlow = (mode: CashFlowMode, refDate: Date) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  const rangeStart = mode === "daily" ? startOfMonth(refDate) : startOfYear(refDate);
  const rangeEnd = mode === "daily" ? endOfMonth(refDate) : endOfYear(refDate);
  const fromISO = format(rangeStart, "yyyy-MM-dd");
  const toISO = format(rangeEnd, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["cash-flow", clinicId, mode, fromISO, toISO],
    enabled: !!clinicId,
    staleTime: 60_000,
    queryFn: async (): Promise<{ rows: CashFlowRow[]; openingBefore: number }> => {
      if (!clinicId) return { rows: [], openingBefore: 0 };

      // Saldo inicial = realizados antes do início do período.
      const { data: before, error: e1 } = await supabase
        .from("financial_transactions")
        .select("type, amount")
        .eq("clinic_id", clinicId)
        .eq("status", "pago")
        .lt("date", fromISO);
      if (e1) throw e1;
      const openingBefore = (before ?? []).reduce(
        (s, t) => s + (t.type === "receita" ? Number(t.amount) : -Number(t.amount)),
        0,
      );

      // Transações realizadas dentro do período.
      const { data: rows, error: e2 } = await supabase
        .from("financial_transactions")
        .select("type, amount, date")
        .eq("clinic_id", clinicId)
        .eq("status", "pago")
        .gte("date", fromISO)
        .lte("date", toISO);
      if (e2) throw e2;

      const buckets =
        mode === "daily"
          ? eachDayOfInterval({ start: rangeStart, end: rangeEnd })
          : eachMonthOfInterval({ start: rangeStart, end: rangeEnd });

      const keyOf = (d: Date) => (mode === "daily" ? format(d, "yyyy-MM-dd") : format(d, "yyyy-MM"));
      const labelOf = (d: Date) =>
        mode === "daily" ? format(d, "dd") : format(d, "MMM", { locale: ptBR });

      const agg: Record<string, { entrada: number; saida: number }> = {};
      for (const t of rows ?? []) {
        const d = new Date(t.date);
        const k = keyOf(d);
        if (!agg[k]) agg[k] = { entrada: 0, saida: 0 };
        if (t.type === "receita") agg[k].entrada += Number(t.amount);
        else agg[k].saida += Number(t.amount);
      }

      let running = openingBefore;
      const result: CashFlowRow[] = buckets.map((d) => {
        const k = keyOf(d);
        const { entrada, saida } = agg[k] ?? { entrada: 0, saida: 0 };
        const opening = running;
        const res = entrada - saida;
        running = opening + res;
        return {
          label: labelOf(d),
          key: k,
          openingBalance: opening,
          entrada,
          saida,
          result: res,
          closingBalance: running,
        };
      });

      return { rows: result, openingBefore };
    },
  });
};
