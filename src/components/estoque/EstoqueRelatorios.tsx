import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { DollarSign, AlertTriangle, Clock, Activity } from "lucide-react";
import type { InventoryItem, InventoryMovement } from "@/types/clinic";

interface Props {
  items: InventoryItem[];
  movements: InventoryMovement[];
  isLoading: boolean;
}

const PIE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"];

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const EstoqueRelatorios = ({ items, movements, isLoading }: Props) => {
  // ---- Summary card computations ----

  const totalStockValue = useMemo(() => {
    return items.reduce((sum, item) => sum + item.quantity * (item.cost_per_unit || 0), 0);
  }, [items]);

  const belowMinCount = useMemo(() => {
    return items.filter((item) => item.quantity < item.min_quantity).length;
  }, [items]);

  const expiringIn30Days = useMemo(() => {
    const now = new Date();
    const limit = new Date();
    limit.setDate(limit.getDate() + 30);
    return items.filter((item) => {
      if (!item.expiry_date) return false;
      const exp = new Date(item.expiry_date);
      return exp >= now && exp <= limit;
    }).length;
  }, [items]);

  const movementsThisMonth = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return movements.filter((m) => new Date(m.movement_date) >= startOfMonth).length;
  }, [movements]);

  // ---- Bar chart: Movimentacoes por Mes (last 6 months) ----

  const barChartData = useMemo(() => {
    const months: Record<string, { entradas: number; saidas: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      months[key] = { entradas: 0, saidas: 0 };
    }

    movements.forEach((m) => {
      const d = new Date(m.movement_date);
      const key = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
      if (months[key]) {
        if (m.movement_type === "entrada") {
          months[key].entradas += m.quantity;
        } else {
          months[key].saidas += m.quantity;
        }
      }
    });

    return Object.entries(months).map(([name, vals]) => ({ name, ...vals }));
  }, [movements]);

  // ---- Pie chart: Distribuicao por Categoria ----

  const pieChartData = useMemo(() => {
    const categoryMap: Record<string, number> = {};
    items.forEach((item) => {
      const cat = item.category || "Sem Categoria";
      const value = item.quantity * (item.cost_per_unit || 0);
      categoryMap[cat] = (categoryMap[cat] || 0) + value;
    });

    return Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .filter((entry) => entry.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [items]);

  // ---- Table: Produtos Mais Consumidos (top 10 exits this month) ----

  const topConsumed = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const exitMap: Record<string, { name: string; quantity: number; totalCost: number }> = {};

    movements.forEach((m) => {
      if (m.movement_type !== "saida") return;
      if (new Date(m.movement_date) < startOfMonth) return;

      const itemName = m.item?.name || m.item_id;
      if (!exitMap[m.item_id]) {
        exitMap[m.item_id] = { name: itemName, quantity: 0, totalCost: 0 };
      }
      exitMap[m.item_id].quantity += m.quantity;
      exitMap[m.item_id].totalCost += m.total_cost || (m.unit_cost || 0) * m.quantity;
    });

    return Object.values(exitMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);
  }, [movements]);

  // ---- Loading state ----

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[380px] rounded-lg" />
        <Skeleton className="h-[380px] rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  // ---- Render ----

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Valor Total em Estoque */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <DollarSign className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Valor Total em Estoque</p>
              <p className="font-display text-xl font-bold">
                R$ {formatCurrency(totalStockValue)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Itens Abaixo do Minimo */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-100 dark:bg-yellow-900/30">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Itens Abaixo do Minimo</p>
              <p className="font-display text-xl font-bold">{belowMinCount}</p>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Produtos Vencendo em 30 dias */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30">
              <Clock className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Vencendo em 30 dias</p>
              <p className="font-display text-xl font-bold">{expiringIn30Days}</p>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Movimentacoes no Mes */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30">
              <Activity className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Movimentacoes no Mes</p>
              <p className="font-display text-xl font-bold">{movementsThisMonth}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bar Chart: Movimentacoes por Mes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Movimentacoes por Mes</CardTitle>
        </CardHeader>
        <CardContent>
          {barChartData.every((d) => d.entradas === 0 && d.saidas === 0) ? (
            <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
              Sem movimentacoes no periodo
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={barChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12 }}
                  stroke="hsl(var(--muted-foreground))"
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  stroke="hsl(var(--muted-foreground))"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="entradas"
                  name="Entradas"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="saidas"
                  name="Saidas"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Pie Chart: Distribuicao por Categoria */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Distribuicao por Categoria</CardTitle>
        </CardHeader>
        <CardContent>
          {pieChartData.length === 0 ? (
            <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
              Sem dados de categorias
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieChartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, percent }) =>
                    `${name} (${(percent * 100).toFixed(0)}%)`
                  }
                >
                  {pieChartData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                  formatter={(value: number) => `R$ ${formatCurrency(value)}`}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Table: Produtos Mais Consumidos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Produtos Mais Consumidos</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {topConsumed.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              Sem saidas registradas neste mes
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Qtd Saidas</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topConsumed.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">
                      R$ {formatCurrency(item.totalCost)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EstoqueRelatorios;
