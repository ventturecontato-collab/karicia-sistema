import { formatCurrency } from "@/utils/formatters";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface TooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
}

interface RevenueTooltipProps extends TooltipProps {
  data: { month: string; faturamento: number }[];
}

export function RevenueTooltip({ active, payload, label, data }: RevenueTooltipProps) {
  if (!active || !payload?.length) return null;
  const value = payload[0].value as number;
  const avg = data.length > 0 ? data.reduce((s, d) => s + d.faturamento, 0) / data.length : 0;
  const idx = data.findIndex((d) => d.month === label);
  let variation: number | null = null;
  if (idx > 0 && data[idx - 1].faturamento > 0) {
    variation = ((value - data[idx - 1].faturamento) / data[idx - 1].faturamento) * 100;
  }

  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[200px]">
      <p className="font-semibold text-sm text-foreground">{label}</p>
      <p className="text-lg font-bold text-primary mt-1">{formatCurrency(value)}</p>
      <div className="mt-2 space-y-1 border-t border-border/40 pt-2">
        <p className="text-xs text-muted-foreground">Média do período: {formatCurrency(avg)}</p>
        {variation !== null && (
          <div className={`flex items-center gap-1 text-xs font-medium ${variation > 0 ? "text-emerald-600" : variation < 0 ? "text-destructive" : "text-muted-foreground"}`}>
            {variation > 0 ? <TrendingUp className="h-3 w-3" /> : variation < 0 ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
            {variation > 0 ? "+" : ""}{variation.toFixed(1)}% vs mês anterior
          </div>
        )}
      </div>
    </div>
  );
}

export function BarTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  const entradas = payload.find((p) => p.dataKey === "entradas")?.value ?? 0;
  const saidas = payload.find((p) => p.dataKey === "saidas")?.value ?? 0;
  const saldo = entradas - saidas;

  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[180px]">
      <p className="font-semibold text-sm text-foreground">{label}</p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "hsl(152,60%,42%)" }} /> Entradas</span>
          <span className="text-xs font-semibold text-emerald-600">{formatCurrency(entradas)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "hsl(0,72%,51%)" }} /> Saídas</span>
          <span className="text-xs font-semibold text-destructive">{formatCurrency(saidas)}</span>
        </div>
        <div className="border-t border-border/40 pt-1.5 flex items-center justify-between">
          <span className="text-xs font-medium">Saldo</span>
          <span className={`text-xs font-bold ${saldo >= 0 ? "text-emerald-600" : "text-destructive"}`}>{formatCurrency(saldo)}</span>
        </div>
      </div>
    </div>
  );
}

interface PieTooltipProps extends TooltipProps {
  total: number;
}

export function PieTooltip({ active, payload, total }: PieTooltipProps) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const value = entry.value as number;
  const pct = total > 0 ? ((value / total) * 100).toFixed(1) : "0";

  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[160px]">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.payload?.fill }} />
        <p className="font-semibold text-sm text-foreground">{entry.name}</p>
      </div>
      <p className="text-lg font-bold mt-1">{formatCurrency(value)}</p>
      <p className="text-xs text-muted-foreground">{pct}% do total</p>
    </div>
  );
}
