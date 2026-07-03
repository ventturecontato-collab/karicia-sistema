import { useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { CalendarClock } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { STATUS_COLORS, STATUS_LABELS } from "@/hooks/useAppointments";
import type { StatusCount } from "@/hooks/useDashboardReports";

/** Ordem fixa das 5 categorias. */
const ORDER = ["agendada", "confirmada", "em_atendimento", "realizada", "cancelada"];

interface Props {
  data: StatusCount[];
  isLoading?: boolean;
}

/**
 * Donut de status dos agendamentos (5 categorias) — ref print 31 (Relatório de
 * categorias) com tokens nossos. Cores semânticas de STATUS_COLORS.
 */
export function AppointmentStatusDonut({ data, isLoading }: Props) {
  const { chartData, total } = useMemo(() => {
    const byStatus = new Map(data.map((d) => [d.status, d.count]));
    const rows = ORDER.map((status) => ({
      key: status,
      name: STATUS_LABELS[status] ?? status,
      value: byStatus.get(status) ?? 0,
      color: STATUS_COLORS[status] ?? "#94a3b8",
    }));
    return { chartData: rows, total: rows.reduce((s, r) => s + r.value, 0) };
  }, [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base">Status dos agendamentos</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[220px] w-full" />
        ) : total === 0 ? (
          <EmptyState
            variant="plain"
            icon={CalendarClock}
            title="Sem agendamentos no período"
            description="Os status aparecem aqui conforme você agenda."
          />
        ) : (
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <div className="relative h-[180px] w-[180px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData.filter((d) => d.value > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={82}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                  >
                    {chartData
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "var(--radius)",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                  {total}
                </span>
                <span className="text-[11px] text-muted-foreground">total</span>
              </div>
            </div>

            {/* Legenda com contagem (estilo Clínica Experts) — robusta a corte:
                bolinha+nome encolhem; valor/% nunca cortam (shrink-0). */}
            <ul className="w-full min-w-0 flex-1 space-y-2.5">
              {chartData.map((row) => {
                const pct = total > 0 ? Math.round((row.value / total) * 100) : 0;
                return (
                  <li key={row.key} className="flex items-center gap-2 text-sm">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground" title={row.name}>
                      {row.name}
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums">
                      <span className="font-semibold text-foreground">{row.value}</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">{pct}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default AppointmentStatusDonut;
