import { useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { ChevronLeft, ChevronRight, PieChart as PieIcon } from "lucide-react";
import { addMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/utils/formatters";

const RECEITA_COLORS = ["#10b981", "#34d399", "#6ee7b7", "#059669", "#047857", "#a7f3d0"];
const DESPESA_COLORS = ["#ef4444", "#f87171", "#fca5a5", "#dc2626", "#b91c1c", "#fecaca"];

interface CatSlice {
  name: string;
  value: number;
}

const CategoryDonut = ({
  title,
  data,
  colors,
}: {
  title: string;
  data: CatSlice[];
  colors: string[];
}) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Card>
      <CardContent className="p-4">
        <h3 className="mb-2 font-display text-sm font-semibold">{title}</h3>
        {data.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Sem dados no período.</p>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {data.map((_, i) => (
                    <Cell key={i} fill={colors[i % colors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1.5">
              {data.map((d, i) => {
                const pct = total > 0 ? (d.value / total) * 100 : 0;
                return (
                  <div key={d.name} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colors[i % colors.length] }} />
                    <span className="flex-1 truncate text-muted-foreground">{d.name}</span>
                    <span className="tabular-nums text-muted-foreground">{pct.toFixed(0)}%</span>
                    <span className="w-24 text-right font-medium tabular-nums">{formatCurrency(d.value)}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

const FinanceiroRelCategorias = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const [refDate, setRefDate] = useState(new Date());

  const from = format(startOfMonth(refDate), "yyyy-MM-dd");
  const to = format(endOfMonth(refDate), "yyyy-MM-dd");

  const { data, isLoading } = useQuery({
    queryKey: ["cat-report", clinicId, from, to],
    enabled: !!clinicId,
    staleTime: 30_000,
    queryFn: async () => {
      if (!clinicId) return { receitas: [], despesas: [] };
      const { data: rows, error } = await supabase
        .from("financial_transactions")
        .select("type, category, amount")
        .eq("clinic_id", clinicId)
        .gte("date", from)
        .lte("date", to);
      if (error) throw error;
      const group = (type: string) => {
        const map: Record<string, number> = {};
        (rows ?? []).filter((t) => t.type === type).forEach((t) => {
          const cat = t.category || "Outros";
          map[cat] = (map[cat] || 0) + Number(t.amount);
        });
        return Object.entries(map)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value);
      };
      return { receitas: group("receita"), despesas: group("despesa") };
    },
  });

  const receitas = data?.receitas ?? [];
  const despesas = data?.despesas ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-2">
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setRefDate((d) => addMonths(d, -1))} aria-label="Mês anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[160px] text-center text-sm font-medium capitalize">
          {format(refDate, "MMMM 'de' yyyy", { locale: ptBR })}
        </span>
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setRefDate((d) => addMonths(d, 1))} aria-label="Próximo mês">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : receitas.length === 0 && despesas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <PieIcon className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">Nenhum lançamento neste mês.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <CategoryDonut title="Receitas por categoria" data={receitas} colors={RECEITA_COLORS} />
          <CategoryDonut title="Despesas por categoria" data={despesas} colors={DESPESA_COLORS} />
        </div>
      )}
    </div>
  );
};

export default FinanceiroRelCategorias;
