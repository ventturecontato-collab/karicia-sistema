import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { TrendingUp, TrendingDown, DollarSign, ArrowUpCircle, ArrowDownCircle, BarChart3, Target, AlertTriangle, ChevronRight } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Progress } from "@/components/ui/progress";
import { RevenueTooltip, BarTooltip, PieTooltip } from "./ChartTooltips";
import { ICON_MAP } from "./CategoryBadge";
import ActivePieShape from "./ActivePieShape";
import PaymentAlertCard from "./PaymentAlertCard";
import InsightsPanel from "./InsightsPanel";
import { useCategories } from "@/hooks/useCategories";
import { usePaymentAlerts } from "@/hooks/usePaymentAlerts";
import type { FinancialMetrics } from "@/hooks/useFinancial";
import type { FinancialTransaction, FinancialGoal } from "@/types/clinic";
import { isBefore, isToday } from "date-fns";
import { Tag } from "lucide-react";

const FALLBACK_RECEITA_COLORS = ["hsl(228,100%,50%)", "hsl(152,60%,42%)", "hsl(38,92%,50%)", "hsl(262,83%,58%)", "hsl(199,89%,48%)", "hsl(330,80%,55%)"];
const FALLBACK_DESPESA_COLORS = ["hsl(0,72%,51%)", "hsl(25,95%,53%)", "hsl(45,93%,47%)", "hsl(280,60%,50%)", "hsl(190,80%,42%)", "hsl(340,65%,47%)"];

interface Props {
  metrics?: FinancialMetrics;
  monthlyEvolution: { month: string; entradas: number; saidas: number; faturamento: number }[];
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
  currentGoal?: FinancialGoal;
  pendingTransactions: FinancialTransaction[];
  recentTransactions: FinancialTransaction[];
  onViewAllTransactions: () => void;
  onViewPending: () => void;
  dateFrom: string;
  dateTo: string;
}

const formatAxisCurrency = (v: number) => `R$${(v / 1000).toFixed(0)}k`;

const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="fill-white text-[11px] font-semibold" style={{ textShadow: "0 1px 2px rgba(0,0,0,0.3)" }}>
      {(percent * 100).toFixed(0)}%
    </text>
  );
};

export default function FinanceiroDashboard({
  metrics, monthlyEvolution, categoryBreakdown, currentGoal, pendingTransactions, recentTransactions, onViewAllTransactions, onViewPending, dateFrom, dateTo,
}: Props) {
  const m = metrics || { totalRevenue: 0, totalEntries: 0, totalExits: 0, entryCount: 0, exitCount: 0, ticketMedio: 0, revenueChange: 0 };
  const { categories } = useCategories();
  const { alerts, dismissAlert } = usePaymentAlerts();
  const overdueCount = pendingTransactions.filter((t) => t.due_date && isBefore(new Date(t.due_date), new Date()) && !isToday(new Date(t.due_date))).length;
  const todayCount = pendingTransactions.filter((t) => t.due_date && isToday(new Date(t.due_date))).length;

  const [activeReceitaIndex, setActiveReceitaIndex] = useState<number | undefined>(undefined);
  const [activeDespesaIndex, setActiveDespesaIndex] = useState<number | undefined>(undefined);

  const receitaTotal = categoryBreakdown.receitas.reduce((s, d) => s + d.value, 0);
  const despesaTotal = categoryBreakdown.despesas.reduce((s, d) => s + d.value, 0);

  // Goal progress
  let goalProgress = 0;
  let goalCurrent = 0;
  if (currentGoal) {
    goalCurrent = m.totalEntries;
    goalProgress = currentGoal.target_amount > 0 ? Math.min((goalCurrent / Number(currentGoal.target_amount)) * 100, 150) : 0;
  }

  const goalColor = goalProgress >= 100 ? "text-emerald-500" : goalProgress >= 80 ? "text-yellow-500" : goalProgress >= 50 ? "text-primary" : "text-destructive";

  const topAlerts = alerts.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Insights Panel */}
      <InsightsPanel
        metrics={metrics}
        monthlyEvolution={monthlyEvolution}
        categoryBreakdown={categoryBreakdown}
        currentGoal={currentGoal}
        dateFrom={dateFrom}
        dateTo={dateTo}
      />

      {/* Payment Alerts */}
      {topAlerts.length > 0 && (
        <Card className="border-destructive/20">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                Alertas de Vencimento ({alerts.length})
              </CardTitle>
              {alerts.length > 5 && (
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={onViewPending}>
                  Ver todos <ChevronRight className="h-3 w-3" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {topAlerts.map((alert) => (
              <PaymentAlertCard key={alert.id} alert={alert} onDismiss={(id) => dismissAlert.mutate(id)} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Faturamento Total</p>
                <p className="text-2xl font-bold">{formatCurrency(m.totalRevenue)}</p>
              </div>
              <div className="rounded-full bg-primary/10 p-3"><DollarSign className="h-5 w-5 text-primary" /></div>
            </div>
            <div className={`mt-2 flex items-center gap-1 text-xs ${m.revenueChange > 0 ? "text-emerald-600" : m.revenueChange < 0 ? "text-destructive" : "text-muted-foreground"}`}>
              {m.revenueChange > 0 ? <TrendingUp className="h-3 w-3" /> : m.revenueChange < 0 ? <TrendingDown className="h-3 w-3" /> : null}
              {m.revenueChange > 0 ? "+" : ""}{m.revenueChange.toFixed(1)}% vs período anterior
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Entradas</p>
                <p className="text-2xl font-bold text-emerald-600">{formatCurrency(m.totalEntries)}</p>
              </div>
              <div className="rounded-full bg-emerald-100 p-3 dark:bg-emerald-900"><ArrowUpCircle className="h-5 w-5 text-emerald-600" /></div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{m.entryCount} lançamentos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Saídas</p>
                <p className="text-2xl font-bold text-destructive">{formatCurrency(m.totalExits)}</p>
              </div>
              <div className="rounded-full bg-red-100 p-3 dark:bg-red-900"><ArrowDownCircle className="h-5 w-5 text-destructive" /></div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{m.exitCount} lançamentos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Ticket Médio</p>
                <p className="text-2xl font-bold">{formatCurrency(m.ticketMedio)}</p>
              </div>
              <div className="rounded-full bg-primary/10 p-3"><BarChart3 className="h-5 w-5 text-primary" /></div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Por entrada paga</p>
          </CardContent>
        </Card>
      </div>

      {/* Alerts */}
      {(overdueCount > 0 || todayCount > 0) && (
        <div className="flex flex-wrap gap-3">
          {overdueCount > 0 && (
            <button onClick={onViewPending} className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors">
              <AlertTriangle className="h-4 w-4" /> {overdueCount} conta{overdueCount > 1 ? "s" : ""} vencida{overdueCount > 1 ? "s" : ""}
            </button>
          )}
          {todayCount > 0 && (
            <button onClick={onViewPending} className="flex items-center gap-2 rounded-lg border border-yellow-500/30 bg-yellow-50 px-4 py-2 text-sm text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400 hover:bg-yellow-100 transition-colors">
              <AlertTriangle className="h-4 w-4" /> {todayCount} conta{todayCount > 1 ? "s" : ""} vencendo hoje
            </button>
          )}
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Area Chart - Faturamento */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Faturamento — Últimos 6 Meses</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyEvolution}>
                  <defs>
                    <linearGradient id="gradientFaturamento" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(228,100%,50%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(228,100%,50%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                  <XAxis dataKey="month" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={formatAxisCurrency} />
                  <Tooltip content={<RevenueTooltip data={monthlyEvolution} />} />
                  <Area
                    type="monotone"
                    dataKey="faturamento"
                    name="Faturamento"
                    stroke="hsl(228,100%,50%)"
                    strokeWidth={3}
                    fill="url(#gradientFaturamento)"
                    dot={{ r: 5, fill: "hsl(228,100%,50%)", strokeWidth: 2, stroke: "hsl(var(--background))" }}
                    activeDot={{ r: 7, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                    animationDuration={1500}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Bar Chart - Entradas vs Saídas */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Entradas vs Saídas</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyEvolution} barGap={4} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                  <XAxis dataKey="month" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={formatAxisCurrency} />
                  <Tooltip content={<BarTooltip />} />
                  <Legend
                    formatter={(value) => <span className="text-xs text-foreground">{value}</span>}
                  />
                  <Bar dataKey="entradas" name="Entradas" fill="hsl(152,60%,42%)" radius={[6, 6, 0, 0]} animationDuration={1200} animationEasing="ease-out" />
                  <Bar dataKey="saidas" name="Saídas" fill="hsl(0,72%,51%)" radius={[6, 6, 0, 0]} animationDuration={1200} animationEasing="ease-out" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Donut - Receitas */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Receitas por Categoria</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {categoryBreakdown.receitas.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown.receitas}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={100}
                      paddingAngle={4}
                      activeIndex={activeReceitaIndex}
                      activeShape={ActivePieShape}
                      onMouseEnter={(_, i) => setActiveReceitaIndex(i)}
                      onMouseLeave={() => setActiveReceitaIndex(undefined)}
                      label={renderCustomizedLabel}
                      labelLine={false}
                      animationBegin={0}
                      animationDuration={1000}
                      animationEasing="ease-out"
                    >
                      {categoryBreakdown.receitas.map((entry, i) => {
                        const cat = categories.find(c => c.name === entry.name && c.type === "receita");
                        return <Cell key={i} fill={cat?.color_hex || FALLBACK_RECEITA_COLORS[i % FALLBACK_RECEITA_COLORS.length]} />;
                      })}
                    </Pie>
                    <Tooltip content={<PieTooltip total={receitaTotal} />} />
                    <Legend formatter={(value) => {
                      const cat = categories.find(c => c.name === value && c.type === "receita");
                      const Icon = cat ? (ICON_MAP[cat.icon_name] || Tag) : Tag;
                      return (
                        <span className="text-xs inline-flex items-center gap-1">
                          <Icon className="h-3 w-3" style={{ color: cat?.color_hex }} />
                          {value}
                        </span>
                      );
                    }} />
                    {/* Center text */}
                    <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" className="fill-foreground text-sm font-bold">
                      {formatCurrency(receitaTotal)}
                    </text>
                    <text x="50%" y="54%" textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-[10px]">
                      Total
                    </text>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Sem dados no período</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Donut - Despesas */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Despesas por Categoria</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {categoryBreakdown.despesas.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown.despesas}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={100}
                      paddingAngle={4}
                      activeIndex={activeDespesaIndex}
                      activeShape={ActivePieShape}
                      onMouseEnter={(_, i) => setActiveDespesaIndex(i)}
                      onMouseLeave={() => setActiveDespesaIndex(undefined)}
                      label={renderCustomizedLabel}
                      labelLine={false}
                      animationBegin={0}
                      animationDuration={1000}
                      animationEasing="ease-out"
                    >
                      {categoryBreakdown.despesas.map((entry, i) => {
                        const cat = categories.find(c => c.name === entry.name && c.type === "despesa");
                        return <Cell key={i} fill={cat?.color_hex || FALLBACK_DESPESA_COLORS[i % FALLBACK_DESPESA_COLORS.length]} />;
                      })}
                    </Pie>
                    <Tooltip content={<PieTooltip total={despesaTotal} />} />
                    <Legend formatter={(value) => {
                      const cat = categories.find(c => c.name === value && c.type === "despesa");
                      const Icon = cat ? (ICON_MAP[cat.icon_name] || Tag) : Tag;
                      return (
                        <span className="text-xs inline-flex items-center gap-1">
                          <Icon className="h-3 w-3" style={{ color: cat?.color_hex }} />
                          {value}
                        </span>
                      );
                    }} />
                    <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" className="fill-foreground text-sm font-bold">
                      {formatCurrency(despesaTotal)}
                    </text>
                    <text x="50%" y="54%" textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-[10px]">
                      Total
                    </text>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Sem dados no período</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Goal Card */}
      {currentGoal && (
        <Card className="border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Meta do Período</h3>
                {goalProgress >= 100 && <span className="text-lg">🏆</span>}
              </div>
              <span className={`text-2xl font-bold ${goalColor}`}>{goalProgress.toFixed(0)}%</span>
            </div>
            <Progress value={Math.min(goalProgress, 100)} className="mt-4 h-3" />
            <div className="mt-3 flex justify-between text-sm">
              <span>{formatCurrency(goalCurrent)}</span>
              <span className="text-muted-foreground">/ {formatCurrency(Number(currentGoal.target_amount))}</span>
            </div>
            {goalProgress < 100 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Faltam {formatCurrency(Number(currentGoal.target_amount) - goalCurrent)} para atingir a meta
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Transactions */}
      <Card>
        <CardHeader className="flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Lançamentos Recentes</CardTitle>
          <button onClick={onViewAllTransactions} className="text-xs text-primary hover:underline">Ver todos</button>
        </CardHeader>
        <CardContent>
          {recentTransactions.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Nenhum lançamento no período</p>
          ) : (
            <div className="space-y-2">
              {recentTransactions.slice(0, 8).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-3">
                    <Badge variant={tx.type === "receita" ? "default" : "destructive"} className="text-xs">
                      {tx.type === "receita" ? "Entrada" : "Saída"}
                    </Badge>
                    <div>
                      <p className="text-sm font-medium">{tx.description || "—"}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(tx.date)} · {tx.category}</p>
                    </div>
                  </div>
                  <span className={`font-semibold text-sm ${tx.type === "receita" ? "text-emerald-600" : "text-destructive"}`}>
                    {tx.type === "receita" ? "+" : "-"}{formatCurrency(Number(tx.amount))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
