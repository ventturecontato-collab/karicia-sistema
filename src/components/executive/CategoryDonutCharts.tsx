import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import ActivePieShape from "@/components/financeiro/ActivePieShape";
import { formatCurrency } from "@/utils/formatters";

const RECEITA_COLORS = ["hsl(152,60%,42%)", "hsl(199,89%,48%)", "hsl(262,83%,58%)", "hsl(38,92%,50%)", "hsl(228,100%,50%)", "hsl(330,80%,55%)"];
const DESPESA_COLORS = ["hsl(0,72%,51%)", "hsl(25,95%,53%)", "hsl(45,93%,47%)", "hsl(280,60%,50%)", "hsl(190,80%,42%)", "hsl(340,65%,47%)"];

interface Props {
  revenueByCategory: { name: string; value: number }[];
  expenseByCategory: { name: string; value: number }[];
  isLoading: boolean;
}

function PieTooltip({ active, payload, total }: { active?: boolean; payload?: any[]; total: number }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const value = entry.value as number;
  const pct = total > 0 ? ((value / total) * 100).toFixed(1) : "0";
  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[160px]">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.payload?.fill }} />
        <p className="font-semibold text-sm">{entry.name}</p>
      </div>
      <p className="text-lg font-bold mt-1">{formatCurrency(value)}</p>
      <p className="text-xs text-muted-foreground">{pct}% do total</p>
    </div>
  );
}

function DonutChart({ data, colors, title, isLoading }: { data: { name: string; value: number }[]; colors: string[]; title: string; isLoading: boolean }) {
  const [activeIndex, setActiveIndex] = useState<number | undefined>(undefined);
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : data.length === 0 ? (
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">Sem dados</div>
        ) : (
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  activeIndex={activeIndex}
                  activeShape={ActivePieShape}
                  onMouseEnter={(_, i) => setActiveIndex(i)}
                  onMouseLeave={() => setActiveIndex(undefined)}
                  animationDuration={1000}
                >
                  {data.map((_, i) => (
                    <Cell key={i} fill={colors[i % colors.length]} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip total={total} />} />
                <Legend formatter={(value) => <span className="text-xs">{value}</span>} />
                <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" className="fill-foreground text-sm font-bold">
                  {formatCurrency(total)}
                </text>
                <text x="50%" y="54%" textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-[10px]">
                  Total
                </text>
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function CategoryDonutCharts({ revenueByCategory, expenseByCategory, isLoading }: Props) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DonutChart data={revenueByCategory} colors={RECEITA_COLORS} title="Receitas por Categoria" isLoading={isLoading} />
      <DonutChart data={expenseByCategory} colors={DESPESA_COLORS} title="Despesas por Categoria" isLoading={isLoading} />
    </div>
  );
}
