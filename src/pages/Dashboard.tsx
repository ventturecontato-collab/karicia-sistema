import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  CalendarDays,
  DollarSign,
  Clock,
  UserPlus,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/hooks/useDashboard";
import { useDashboardReports } from "@/hooks/useDashboardReports";
import { PeriodFilter } from "@/components/shared/PeriodFilter";
import { AppointmentStatusDonut } from "@/components/dashboard/AppointmentStatusDonut";
import { AppointmentsByProfessionalChart } from "@/components/dashboard/AppointmentsByProfessionalChart";
import { LeadArrivalHeatmap } from "@/components/dashboard/LeadArrivalHeatmap";
import type { PeriodValue } from "@/components/shared/types";

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const Dashboard = () => {
  const [period, setPeriod] = useState<PeriodValue>("month");
  const {
    patientStats,
    appointmentStats,
    revenueStats,
    leadsStats,
    monthlyChartData,
    upcomingAppointments,
    isLoading,
    isError,
  } = useDashboard();

  const { data: reports, isLoading: reportsLoading } = useDashboardReports(period);

  const stats = [
    { label: "Pacientes", value: patientStats.count.toLocaleString("pt-BR"), icon: Users, trend: patientStats.trend },
    { label: "Consultas Hoje", value: String(appointmentStats.count), icon: CalendarDays, trend: appointmentStats.trend },
    { label: "Receita Mensal", value: formatCurrency(revenueStats.amount), icon: DollarSign, trend: revenueStats.trend },
    { label: "Novos Leads", value: String(leadsStats.count), icon: UserPlus, trend: leadsStats.trend },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Visão geral da sua clínica</p>
      </div>

      {/* Card de Filtros (ref print 01/03 Clínica Experts) */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-sm font-semibold text-foreground">Filtros</span>
          <PeriodFilter value={period} onChange={setPeriod} />
        </CardContent>
      </Card>

      {isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center text-sm text-destructive">
          Erro ao carregar alguns dados do dashboard. Recarregue a página para tentar novamente.
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent">
                <stat.icon className="h-5 w-5 text-accent-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-20 mt-1" />
                ) : (
                  <div className="flex items-baseline gap-2">
                    <p className="font-display text-xl font-bold text-foreground">{stat.value}</p>
                    <span className="text-xs font-medium text-success">{stat.trend}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">Consultas e Receita</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[280px] w-full" />
            ) : monthlyChartData.length === 0 ? (
              <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
                Sem dados no período
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={monthlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "var(--radius)",
                    }}
                  />
                  <Bar dataKey="consultas" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Donut de status (5 categorias, respeita o período) */}
        <AppointmentStatusDonut data={reports?.statusCounts ?? []} isLoading={reportsLoading} />
      </div>

      {/* Relatórios do período: profissional + chegada de leads */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AppointmentsByProfessionalChart
          data={reports?.byProfessional ?? []}
          isLoading={reportsLoading}
        />
        <LeadArrivalHeatmap data={reports?.leadArrivals ?? []} period={period} isLoading={reportsLoading} />
      </div>

      {/* Upcoming appointments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-base">
            <Clock className="h-4 w-4 text-primary" />
            Próximas Consultas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : upcomingAppointments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma consulta agendada</p>
          ) : (
            <div className="space-y-3">
              {upcomingAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent/30"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm font-semibold text-primary">{apt.time}</span>
                    <div>
                      <p className="text-sm font-medium text-foreground">{apt.patient}</p>
                      <p className="text-xs text-muted-foreground">{apt.type}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      apt.status === "confirmado"
                        ? "bg-success/10 text-success"
                        : "bg-warning/10 text-warning"
                    }`}
                  >
                    {apt.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
