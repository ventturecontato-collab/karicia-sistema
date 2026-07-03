import { useMemo } from "react";
import { differenceInCalendarDays } from "date-fns";
import { MessageSquare, Sunrise, Sun, Sunset, Moon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import { buildPeriodRange, type SlotCount } from "@/hooks/useDashboardReports";
import type { PeriodValue } from "@/components/shared/types";

// dow: 0=domingo..6=sábado
const DOW_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
// Lead pode chegar a qualquer hora — cobrir o dia inteiro.
const START_HOUR = 0;
const END_HOUR = 23;

// Turnos do dia (faixas de hora inclusivas) + rótulo e ícone.
const SHIFTS = [
  { key: "madrugada", label: "de madrugada", noun: "Madrugada", from: 0, to: 4, icon: Moon },
  { key: "manha", label: "pela manhã", noun: "Manhã", from: 5, to: 11, icon: Sunrise },
  { key: "tarde", label: "à tarde", noun: "Tarde", from: 12, to: 17, icon: Sun },
  { key: "noite", label: "à noite", noun: "Noite", from: 18, to: 23, icon: Sunset },
] as const;

interface Props {
  data: SlotCount[];
  period: PeriodValue;
  isLoading?: boolean;
}

/**
 * Mapa de calor da CHEGADA de novos leads: dia da semana × hora da primeira
 * mensagem do lead. Intensidade em tons de primary; respeita o 1º dia da
 * semana configurado. (ref print 03 → tokens nossos.)
 */
export function LeadArrivalHeatmap({ data, period, isLoading }: Props) {
  const { data: agendaSettings } = useAgendaSettings();
  const weekStartsOn = agendaSettings?.weekStartsOn ?? 1;

  // Resumo: turno campeão + média de leads/dia no período escolhido.
  const summary = useMemo(() => {
    const totalLeads = data.reduce((s, d) => s + d.count, 0);
    if (totalLeads === 0) return null;

    const byShift = SHIFTS.map((sh) => ({
      ...sh,
      total: data
        .filter((d) => d.hour >= sh.from && d.hour <= sh.to)
        .reduce((s, d) => s + d.count, 0),
    }));
    const top = byShift.reduce((a, b) => (b.total > a.total ? b : a));
    if (top.total === 0) return null;

    const { start, end } = buildPeriodRange(period, weekStartsOn);
    const days = Math.max(1, differenceInCalendarDays(end, start) + 1);
    const avg = top.total / days;
    const avgLabel =
      avg < 10
        ? avg.toFixed(1).replace(".", ",")
        : String(Math.round(avg));

    return { ...top, avgLabel, days };
  }, [data, period, weekStartsOn]);

  const { grid, max, hours, dows, total } = useMemo(() => {
    const g: Record<number, Record<number, number>> = {};
    let mx = 0;
    let tot = 0;
    for (const s of data) {
      g[s.dow] = g[s.dow] ?? {};
      g[s.dow][s.hour] = (g[s.dow][s.hour] ?? 0) + s.count;
      mx = Math.max(mx, g[s.dow][s.hour]);
      tot += s.count;
    }
    const hrs: number[] = [];
    for (let h = START_HOUR; h <= END_HOUR; h++) hrs.push(h);
    const order = weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
    return { grid: g, max: mx, hours: hrs, dows: order, total: tot };
  }, [data, weekStartsOn]);

  const cellStyle = (count: number) => {
    if (count === 0) return undefined;
    const intensity = max > 0 ? count / max : 0;
    return { backgroundColor: `hsl(var(--primary) / ${0.15 + intensity * 0.85})` };
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base">Chegada de novos leads</CardTitle>
        <p className="text-xs text-muted-foreground">
          Dia e horário da primeira mensagem de cada lead
        </p>
      </CardHeader>
      <CardContent>
        {!isLoading && summary && (
          <div className="mb-4 flex items-center gap-3 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <summary.icon className="h-4 w-4" />
            </span>
            <p className="text-sm text-foreground">
              Chegam mais leads{" "}
              <span className="font-semibold text-primary">{summary.label}</span> — em média{" "}
              <span className="font-semibold text-primary">{summary.avgLabel}</span>{" "}
              {summary.avgLabel === "1" ? "lead" : "leads"}/dia
              {summary.days === 1 ? " nesse turno" : ""}
            </p>
          </div>
        )}

        {isLoading ? (
          <Skeleton className="h-[260px] w-full" />
        ) : total === 0 ? (
          <EmptyState
            variant="plain"
            icon={MessageSquare}
            title="Sem novos leads no período"
            description="O mapa de calor de chegada de leads aparece aqui."
          />
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <div className="min-w-[420px]">
              {/* Cabeçalho de dias */}
              <div className="grid grid-cols-[40px_repeat(7,1fr)] gap-1">
                <div />
                {dows.map((d) => (
                  <div key={d} className="text-center text-[11px] font-medium text-muted-foreground">
                    {DOW_LABELS[d]}
                  </div>
                ))}
              </div>
              {/* Linhas por hora */}
              <div className="mt-1 space-y-1">
                {hours.map((h) => (
                  <div key={h} className="grid grid-cols-[40px_repeat(7,1fr)] items-center gap-1">
                    <div className="text-right text-[10px] tabular-nums text-muted-foreground pr-1">
                      {String(h).padStart(2, "0")}h
                    </div>
                    {dows.map((d) => {
                      const count = grid[d]?.[h] ?? 0;
                      return (
                        <Tooltip key={`${d}-${h}`}>
                          <TooltipTrigger asChild>
                            <div
                              className={cn(
                                "h-5 rounded-[4px] border border-border/40 transition-colors",
                                count === 0 && "bg-muted/30",
                              )}
                              style={cellStyle(count)}
                            />
                          </TooltipTrigger>
                          {count > 0 && (
                            <TooltipContent side="top" className="text-xs">
                              {DOW_LABELS[d]} {String(h).padStart(2, "0")}h ·{" "}
                              <span className="font-semibold">{count}</span>{" "}
                              {count === 1 ? "lead" : "leads"}
                            </TooltipContent>
                          )}
                        </Tooltip>
                      );
                    })}
                  </div>
                ))}
              </div>
              {/* Legenda de intensidade */}
              <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
                <span>menos</span>
                <span className="h-3 w-3 rounded-[3px] bg-muted/30 border border-border/40" />
                <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: "hsl(var(--primary) / 0.35)" }} />
                <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: "hsl(var(--primary) / 0.65)" }} />
                <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: "hsl(var(--primary) / 1)" }} />
                <span>mais</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default LeadArrivalHeatmap;
