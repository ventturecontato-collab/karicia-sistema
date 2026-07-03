import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Stethoscope } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import type { ProfessionalCount } from "@/hooks/useDashboardReports";

interface Props {
  data: ProfessionalCount[];
  isLoading?: boolean;
}

/** Encurta o nome para o eixo (primeiro + último sobrenome). */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

/**
 * Barras horizontais de agendamentos por profissional, no período. Cor primária
 * (tokens nossos). Ordenado desc pelo backend.
 */
export function AppointmentsByProfessionalChart({ data, isLoading }: Props) {
  const chartData = data.map((d) => ({
    name: shortName(d.professional_name),
    fullName: d.professional_name,
    count: d.count,
  }));
  // Altura proporcional ao nº de profissionais (mín 200, ~44px por barra).
  const height = Math.max(200, chartData.length * 44 + 24);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base">Agendamentos por profissional</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[220px] w-full" />
        ) : chartData.length === 0 ? (
          <EmptyState
            variant="plain"
            icon={Stethoscope}
            title="Sem agendamentos no período"
            description="A distribuição por profissional aparece aqui."
          />
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <YAxis
                type="category"
                dataKey="name"
                width={110}
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                  fontSize: 12,
                }}
                formatter={(value: number) => [value, "Agendamentos"]}
                labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ""}
              />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export default AppointmentsByProfessionalChart;
