import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatCurrency } from "@/utils/formatters";

interface Props {
  data: { month: string; receita: number; despesa: number }[];
  isLoading: boolean;
}

const formatAxis = (v: number) => v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`;

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const receita = payload.find((p: any) => p.dataKey === "receita")?.value ?? 0;
  const despesa = payload.find((p: any) => p.dataKey === "despesa")?.value ?? 0;
  const saldo = receita - despesa;
  return (
    <div className="rounded-xl border border-border/60 bg-background/95 backdrop-blur-sm p-3.5 shadow-xl min-w-[180px]">
      <p className="font-semibold text-sm">{label}</p>
      <div className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "hsl(152,60%,42%)" }} /> Receita</span>
          <span className="text-xs font-semibold text-emerald-600">{formatCurrency(receita)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: "hsl(0,72%,51%)" }} /> Despesa</span>
          <span className="text-xs font-semibold text-destructive">{formatCurrency(despesa)}</span>
        </div>
        <div className="border-t border-border/40 pt-1.5 flex items-center justify-between">
          <span className="text-xs font-medium">Saldo</span>
          <span className={`text-xs font-bold ${saldo >= 0 ? "text-emerald-600" : "text-destructive"}`}>{formatCurrency(saldo)}</span>
        </div>
      </div>
    </div>
  );
}

export default function RevenueVsExpenseChart({ data, isLoading }: Props) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Receita vs Despesa</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[300px] w-full" />
        ) : data.length === 0 ? (
          <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">Sem dados no período</div>
        ) : (
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barGap={4} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                <XAxis dataKey="month" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={formatAxis} />
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={(value) => <span className="text-xs text-foreground">{value === "receita" ? "Receita" : "Despesa"}</span>} />
                <Bar dataKey="receita" name="Receita" fill="hsl(152,60%,42%)" radius={[6, 6, 0, 0]} animationDuration={1200} />
                <Bar dataKey="despesa" name="Despesa" fill="hsl(0,72%,51%)" radius={[6, 6, 0, 0]} animationDuration={1200} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
