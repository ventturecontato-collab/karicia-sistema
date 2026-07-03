import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/utils/formatters";

interface Props {
  data: { month: string; receita: number; despesa: number }[];
  isLoading: boolean;
}

const formatAxis = (v: number) => v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`;

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const receita = payload.find((p: any) => p.dataKey === "receita")?.value ?? 0;
  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[180px]">
      <p className="font-semibold text-sm">{label}</p>
      <p className="text-lg font-bold text-primary mt-1">{formatCurrency(receita)}</p>
    </div>
  );
}

export default function RevenueAreaChart({ data, isLoading }: Props) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Evolução da Receita</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[300px] w-full" />
        ) : data.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">Sem dados no período</div>
        ) : (
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                <XAxis dataKey="month" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={formatAxis} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="receita"
                  stroke="hsl(152, 60%, 42%)"
                  strokeWidth={3}
                  fill="url(#gradRevenue)"
                  dot={{ r: 4, fill: "hsl(152, 60%, 42%)", strokeWidth: 2, stroke: "hsl(var(--background))" }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                  animationDuration={1200}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
