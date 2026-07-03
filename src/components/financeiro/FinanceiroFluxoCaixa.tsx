import { useState } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, addYears, format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils/formatters";
import { useCashFlow, type CashFlowMode } from "@/hooks/useCashFlow";

const compact = (v: number) =>
  `R$ ${Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}`;

const FinanceiroFluxoCaixa = () => {
  const [mode, setMode] = useState<CashFlowMode>("daily");
  const [refDate, setRefDate] = useState(new Date());
  const { data, isLoading } = useCashFlow(mode, refDate);
  const rows = data?.rows ?? [];

  const periodLabel =
    mode === "daily"
      ? format(refDate, "MMMM 'de' yyyy", { locale: ptBR })
      : format(refDate, "yyyy");

  const shift = (dir: 1 | -1) =>
    setRefDate((d) => (mode === "daily" ? addMonths(d, dir) : addYears(d, dir)));

  const totalEntrada = rows.reduce((s, r) => s + r.entrada, 0);
  const totalSaida = rows.reduce((s, r) => s + r.saida, 0);
  const totalResult = totalEntrada - totalSaida;

  return (
    <div className="space-y-4">
      {/* Toolbar: modo + navegação de período */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
          {(["daily", "monthly"] as CashFlowMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "daily" ? "Diário" : "Mensal"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => shift(-1)} aria-label="Anterior">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[150px] text-center text-sm font-medium capitalize">{periodLabel}</span>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => shift(1)} aria-label="Próximo">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Resumo */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Entradas</p>
          <p className="font-display text-xl font-bold text-emerald-600">{formatCurrency(totalEntrada)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Saídas</p>
          <p className="font-display text-xl font-bold text-red-600">{formatCurrency(totalSaida)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Resultado</p>
          <p className={cn("font-display text-xl font-bold", totalResult >= 0 ? "text-emerald-600" : "text-red-600")}>
            {formatCurrency(totalResult)}
          </p>
        </CardContent></Card>
      </div>

      {/* Gráfico */}
      <Card>
        <CardContent className="p-4">
          <h3 className="mb-3 font-display text-sm font-semibold">Fluxo de caixa</h3>
          {isLoading ? (
            <Skeleton className="h-[280px] w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tickFormatter={compact} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" width={56} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  labelClassName="font-medium"
                  contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="entrada" name="Entradas" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="saida" name="Saídas" fill="#ef4444" radius={[3, 3, 0, 0]} />
                <Line dataKey="closingBalance" name="Saldo" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Tabela */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-4 py-3 text-left font-medium">{mode === "daily" ? "Dia" : "Mês"}</th>
                  <th className="px-4 py-3 text-right font-medium">Saldo inicial</th>
                  <th className="px-4 py-3 text-right font-medium">Entrada</th>
                  <th className="px-4 py-3 text-right font-medium">Saída</th>
                  <th className="px-4 py-3 text-right font-medium">Lucro/Prejuízo</th>
                  <th className="px-4 py-3 text-right font-medium">Saldo final</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b">
                      <td colSpan={6} className="px-4 py-2"><Skeleton className="h-5 w-full" /></td>
                    </tr>
                  ))
                ) : (
                  rows.map((r) => (
                    <tr key={r.key} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-2.5 capitalize">{r.label}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{formatCurrency(r.openingBalance)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-emerald-600">{r.entrada ? formatCurrency(r.entrada) : "—"}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-red-600">{r.saida ? formatCurrency(r.saida) : "—"}</td>
                      <td className={cn("px-4 py-2.5 text-right tabular-nums font-medium", r.result >= 0 ? "text-emerald-600" : "text-red-600")}>
                        {formatCurrency(r.result)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">{formatCurrency(r.closingBalance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FinanceiroFluxoCaixa;
