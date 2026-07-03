import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { Target, Plus } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { isWithinInterval, differenceInDays } from "date-fns";
import { RevenueTooltip } from "./ChartTooltips";
import type { FinancialGoal } from "@/types/clinic";

interface Props {
  goals: FinancialGoal[];
  currentRevenue: number;
  monthlyEvolution: { month: string; faturamento: number }[];
  onNewGoal: () => void;
  onEditGoal: (g: FinancialGoal) => void;
  onDeleteGoal: (id: string) => void;
}

export default function FinanceiroMetas({ goals, currentRevenue, monthlyEvolution, onNewGoal, onEditGoal, onDeleteGoal }: Props) {
  const today = new Date();
  const activeGoal = goals.find((g) => {
    try {
      return isWithinInterval(today, { start: new Date(g.period_start), end: new Date(g.period_end) });
    } catch { return false; }
  });

  const pastGoals = goals.filter((g) => g !== activeGoal);

  let progress = 0;
  let daysLeft = 0;
  let projection = 0;
  if (activeGoal) {
    progress = Number(activeGoal.target_amount) > 0 ? (currentRevenue / Number(activeGoal.target_amount)) * 100 : 0;
    const totalDays = differenceInDays(new Date(activeGoal.period_end), new Date(activeGoal.period_start)) + 1;
    const elapsed = differenceInDays(today, new Date(activeGoal.period_start)) + 1;
    daysLeft = Math.max(0, totalDays - elapsed);
    projection = elapsed > 0 ? (currentRevenue / elapsed) * totalDays : 0;
  }

  const goalColor = progress >= 100 ? "text-emerald-500" : progress >= 80 ? "text-yellow-500" : progress >= 50 ? "text-primary" : "text-destructive";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Metas Financeiras</h3>
        <Button onClick={onNewGoal} size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Meta</Button>
      </div>

      {/* Active Goal */}
      {activeGoal ? (
        <Card className="border-primary/20 bg-gradient-to-br from-background to-primary/5">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="font-semibold">Meta Atual</h3>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(activeGoal.period_start)} — {formatDate(activeGoal.period_end)}
                  </p>
                </div>
                {progress >= 100 && <span className="text-2xl">🏆</span>}
              </div>
              <span className={`text-3xl font-bold ${goalColor}`}>{progress.toFixed(0)}%</span>
            </div>

            <Progress value={Math.min(progress, 100)} className="mt-4 h-4" />

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Realizado</p>
                <p className="font-bold text-lg">{formatCurrency(currentRevenue)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Meta</p>
                <p className="font-bold text-lg">{formatCurrency(Number(activeGoal.target_amount))}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Projeção</p>
                <p className="font-bold text-lg">{formatCurrency(projection)}</p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">⏱️ {daysLeft} dias restantes</span>
              {progress < 100 && (
                <span className="text-muted-foreground">Faltam {formatCurrency(Number(activeGoal.target_amount) - currentRevenue)}</span>
              )}
            </div>

            {activeGoal.description && (
              <p className="mt-3 text-xs text-muted-foreground italic">{activeGoal.description}</p>
            )}

            <div className="mt-4 flex gap-2">
              <Button variant="outline" size="sm" onClick={() => onEditGoal(activeGoal)}>Editar Meta</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center py-10">
            <Target className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-sm font-medium text-muted-foreground">Nenhuma meta ativa</p>
            <Button className="mt-4" onClick={onNewGoal}>Definir Meta</Button>
          </CardContent>
        </Card>
      )}

      {/* Evolution Chart */}
      {monthlyEvolution.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Evolução do Faturamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyEvolution}>
                  <defs>
                    <linearGradient id="gradientMetasFaturamento" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(228,100%,50%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(228,100%,50%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                  <XAxis dataKey="month" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<RevenueTooltip data={monthlyEvolution} />} />
                  <Area
                    type="monotone"
                    dataKey="faturamento"
                    name="Faturamento"
                    stroke="hsl(228,100%,50%)"
                    strokeWidth={3}
                    fill="url(#gradientMetasFaturamento)"
                    dot={{ r: 5, fill: "hsl(228,100%,50%)", strokeWidth: 2, stroke: "hsl(var(--background))" }}
                    activeDot={{ r: 7, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                    animationDuration={1500}
                    animationEasing="ease-out"
                  />
                  {activeGoal && (
                    <ReferenceLine y={Number(activeGoal.target_amount)} stroke="hsl(var(--destructive))" strokeDasharray="5 5" label={{ value: "Meta", position: "right", fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Past Goals */}
      {pastGoals.length > 0 && (
        <div>
          <h3 className="font-medium text-sm mb-3">Histórico de Metas</h3>
          <div className="space-y-2">
            {pastGoals.map((goal) => (
              <Card key={goal.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium text-sm">
                      {goal.period_type === "mensal" ? "Mensal" : goal.period_type === "trimestral" ? "Trimestral" : "Anual"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(goal.period_start)} — {formatDate(goal.period_end)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm">{formatCurrency(Number(goal.target_amount))}</span>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onDeleteGoal(goal.id)}>Excluir</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
