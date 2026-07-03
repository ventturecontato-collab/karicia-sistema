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
import { ChevronLeft, ChevronRight, DollarSign, ShoppingCart, FileText, Receipt } from "lucide-react";
import { addMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import StatCard from "@/components/shared/StatCard";
import { formatCurrency } from "@/utils/formatters";
import { useSalesReport } from "@/hooks/useSalesReport";

const compact = (v: number) =>
  `R$ ${Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}`;

interface Props {
  refDate: Date;
  onChangeMonth: (d: Date) => void;
}

const SalesOverview = ({ refDate, onChangeMonth }: Props) => {
  const { metrics, series, isLoading } = useSalesReport(refDate);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-2">
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => onChangeMonth(addMonths(refDate, -1))} aria-label="Mês anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[160px] text-center text-sm font-medium capitalize">
          {format(refDate, "MMMM 'de' yyyy", { locale: ptBR })}
        </span>
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => onChangeMonth(addMonths(refDate, 1))} aria-label="Próximo mês">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Faturamento" value={formatCurrency(metrics.faturamento)} icon={<DollarSign className="h-4 w-4" />} size="lg" />
        <StatCard label="Vendas" value={String(metrics.vendas)} icon={<ShoppingCart className="h-4 w-4" />} size="lg" />
        <StatCard label="Valor orçado" value={formatCurrency(metrics.valorOrcado)} icon={<FileText className="h-4 w-4" />} size="lg" />
        <StatCard label="Ticket médio" value={formatCurrency(metrics.ticketMedio)} icon={<Receipt className="h-4 w-4" />} size="lg" />
      </div>

      <Card>
        <CardContent className="p-4">
          <h3 className="mb-3 font-display text-sm font-semibold">Orçado × Aprovado</h3>
          {isLoading ? (
            <Skeleton className="h-[280px] w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tickFormatter={compact} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" width={56} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="orcado" name="Orçado" fill="hsl(var(--muted-foreground) / 0.4)" radius={[3, 3, 0, 0]} />
                <Line dataKey="aprovado" name="Aprovado" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SalesOverview;
