import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, AlertTriangle, Calendar, TrendingUp, Flame, ShoppingCart, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from "recharts";
import type { InventoryItem, InventoryMovement } from "@/types/clinic";

interface InventoryStats {
  totalValue: number;
  totalItems: number;
  lowStockCount: number;
  zeroStockCount: number;
  expiringCount: number;
  expiredCount: number;
  monthEntries: number;
  monthExits: number;
  pendingOrders: number;
  pendingOrdersValue: number;
  topConsumed: { name: string; quantity: number }[];
}

interface Props {
  stats: InventoryStats | undefined;
  items: InventoryItem[];
  movements: InventoryMovement[];
  isLoading: boolean;
  onEntry: (item?: InventoryItem) => void;
  onExit: (item?: InventoryItem) => void;
  onViewLowStock: () => void;
  onViewExpiring: () => void;
  onViewOrders: () => void;
}

function buildChartData(movements: InventoryMovement[]) {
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
      const val = m.total_cost || (m.unit_cost || 0) * m.quantity;
      if (m.movement_type === "entrada") months[key].entradas += val;
      else months[key].saidas += val;
    }
  });
  return Object.entries(months).map(([name, vals]) => ({ name, ...vals }));
}

function getCriticalItems(items: InventoryItem[]) {
  const now = new Date();
  const critical: { item: InventoryItem; status: string; urgency: number }[] = [];

  items.forEach((item) => {
    const expiry = item.expiry_date ? new Date(item.expiry_date) : null;
    if (expiry && expiry < now) {
      critical.push({ item, status: "Vencido", urgency: 4 });
    } else if (item.quantity === 0) {
      critical.push({ item, status: "Zerado", urgency: 3 });
    } else if (item.quantity < item.min_quantity) {
      critical.push({ item, status: "Baixo", urgency: 2 });
    } else if (expiry) {
      const diff = (expiry.getTime() - now.getTime()) / 86400000;
      if (diff <= 30) critical.push({ item, status: `Vence ${Math.ceil(diff)}d`, urgency: 1 });
    }
  });

  return critical.sort((a, b) => b.urgency - a.urgency).slice(0, 15);
}

const EstoqueDashboard = ({ stats, items, movements, isLoading, onEntry, onExit, onViewLowStock, onViewExpiring, onViewOrders }: Props) => {
  const chartData = buildChartData(movements);
  const criticalItems = getCriticalItems(items);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-lg" />)}
        </div>
        <Skeleton className="h-80 rounded-lg" />
      </div>
    );
  }

  const s = stats || {
    totalValue: 0, totalItems: 0, lowStockCount: 0, zeroStockCount: 0,
    expiringCount: 0, expiredCount: 0, monthEntries: 0, monthExits: 0,
    pendingOrders: 0, pendingOrdersValue: 0, topConsumed: [],
  };

  const monthBalance = s.monthEntries - s.monthExits;

  return (
    <div className="space-y-6">
      {/* Metric cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Card 1: Total Value */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
              <DollarSign className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Valor Total em Estoque</p>
              <p className="font-display text-xl font-bold">
                R$ {s.totalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">{s.totalItems} itens</p>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Low Stock */}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onViewLowStock}>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-100 dark:bg-yellow-900/30">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Estoque Baixo</p>
              <p className="font-display text-xl font-bold">{s.lowStockCount + s.zeroStockCount} produtos</p>
              <p className="text-xs text-muted-foreground">Abaixo do mínimo</p>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Expiry */}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onViewExpiring}>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30">
              <Calendar className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Validade</p>
              <div className="flex items-baseline gap-3">
                <div>
                  <span className="font-display text-xl font-bold">{s.expiringCount}</span>
                  <span className="text-xs text-muted-foreground ml-1">vencendo</span>
                </div>
                {s.expiredCount > 0 && (
                  <div>
                    <span className="font-display text-xl font-bold text-red-500">{s.expiredCount}</span>
                    <span className="text-xs text-red-500 ml-1">vencidos</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Monthly Movement */}
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30">
              <TrendingUp className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Movimentação (Mês)</p>
              <div className="space-y-0.5 text-xs">
                <p>Entradas: <span className="text-emerald-600 font-medium">R$ {s.monthEntries.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span></p>
                <p>Saídas: <span className="text-red-500 font-medium">R$ {s.monthExits.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span></p>
                <p className={`font-semibold ${monthBalance >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                  Saldo: R$ {monthBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 5: Top Consumed */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 dark:bg-red-900/30">
                <Flame className="h-4 w-4 text-red-500" />
              </div>
              <p className="text-sm text-muted-foreground">Top 5 Mais Usados (Mês)</p>
            </div>
            {s.topConsumed.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sem movimentações no mês</p>
            ) : (
              <ol className="space-y-1">
                {s.topConsumed.map((tc, i) => (
                  <li key={i} className="flex justify-between text-xs">
                    <span className="truncate">{i + 1}. {tc.name}</span>
                    <span className="text-muted-foreground shrink-0 ml-2">({tc.quantity})</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        {/* Card 6: Pending Orders */}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={onViewOrders}>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900/30">
              <ShoppingCart className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pedidos de Compra</p>
              <p className="font-display text-xl font-bold">{s.pendingOrders} pedidos</p>
              <p className="text-xs text-muted-foreground">R$ {s.pendingOrdersValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Evolução do Estoque (Últimos 6 Meses)</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.every((d) => d.entradas === 0 && d.saidas === 0) ? (
            <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
              Sem movimentações no período
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                  formatter={(value: number) => `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                />
                <Legend />
                <Bar dataKey="entradas" name="Entradas" fill="hsl(152, 60%, 42%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="saidas" name="Saídas" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Critical items table */}
      {criticalItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              Ação Necessária ({criticalItems.length} itens)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Qtd</TableHead>
                  <TableHead className="text-right">Mínimo</TableHead>
                  <TableHead>Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {criticalItems.map(({ item, status }) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      <Badge variant={status === "Vencido" || status === "Zerado" ? "destructive" : "secondary"}>
                        {status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{item.min_quantity}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {(status === "Baixo" || status === "Zerado") && (
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => onEntry(item)}>
                            <ArrowDownToLine className="h-3 w-3 mr-1" /> Pedir
                          </Button>
                        )}
                        {status === "Vencido" && (
                          <Button variant="outline" size="sm" className="h-7 text-xs text-red-500" onClick={() => onExit(item)}>
                            <ArrowUpFromLine className="h-3 w-3 mr-1" /> Baixa
                          </Button>
                        )}
                        {status.startsWith("Vence") && (
                          <Button variant="outline" size="sm" className="h-7 text-xs text-orange-500" onClick={() => onExit(item)}>
                            Priorizar
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default EstoqueDashboard;
