import { Skeleton } from "@/components/ui/skeleton";
import {
  DollarSign,
  ArrowDownCircle,
  TrendingUp,
  TrendingDown,
  Percent,
  Receipt,
  UserPlus,
  CalendarDays,
  XCircle,
  Target,
} from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { cn } from "@/lib/utils";

interface Props {
  revenue: number;
  expenses: number;
  netProfit: number;
  profitMargin: number;
  avgTicket: number;
  revenueChange: number;
  newPatients: number;
  newPatientGrowth: number;
  totalAppointments: number;
  cancellationRate: number;
  conversionRate: number;
  isLoading: boolean;
}

interface KPIItem {
  label: string;
  value: string;
  icon: React.ElementType;
  trend?: string;
  trendUp?: boolean;
  iconBg: string;
  iconColor: string;
}

const baseIconBg: Record<string, string> = {
  emerald: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  red: "bg-red-500/12 text-red-500 dark:text-red-400",
  blue: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
  purple: "bg-purple-500/12 text-purple-600 dark:text-purple-400",
  sky: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  indigo: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
  amber: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
};

export default function ExecutiveKPICards(props: Props) {
  const {
    revenue, expenses, netProfit, profitMargin, avgTicket, revenueChange,
    newPatients, newPatientGrowth, totalAppointments, cancellationRate, conversionRate,
    isLoading,
  } = props;

  const financialKPIs: KPIItem[] = [
    {
      label: "Receita",
      value: formatCurrency(revenue),
      icon: DollarSign,
      trend: `${revenueChange >= 0 ? "+" : ""}${revenueChange.toFixed(1)}%`,
      trendUp: revenueChange >= 0,
      iconBg: baseIconBg.emerald,
      iconColor: "",
    },
    {
      label: "Despesas",
      value: formatCurrency(expenses),
      icon: ArrowDownCircle,
      iconBg: baseIconBg.red,
      iconColor: "",
    },
    {
      label: "Lucro Líquido",
      value: formatCurrency(netProfit),
      icon: TrendingUp,
      iconBg: netProfit >= 0 ? baseIconBg.emerald : baseIconBg.red,
      iconColor: "",
    },
    {
      label: "Margem",
      value: `${profitMargin.toFixed(1)}%`,
      icon: Percent,
      iconBg: baseIconBg.blue,
      iconColor: "",
    },
    {
      label: "Ticket Médio",
      value: formatCurrency(avgTicket),
      icon: Receipt,
      iconBg: baseIconBg.purple,
      iconColor: "",
    },
  ];

  const operationalKPIs: KPIItem[] = [
    {
      label: "Novos Pacientes",
      value: String(newPatients),
      icon: UserPlus,
      trend: `${newPatientGrowth >= 0 ? "+" : ""}${newPatientGrowth.toFixed(0)}%`,
      trendUp: newPatientGrowth >= 0,
      iconBg: baseIconBg.sky,
      iconColor: "",
    },
    {
      label: "Consultas",
      value: String(totalAppointments),
      icon: CalendarDays,
      iconBg: baseIconBg.indigo,
      iconColor: "",
    },
    {
      label: "Cancelamento",
      value: `${cancellationRate.toFixed(1)}%`,
      icon: XCircle,
      iconBg: cancellationRate > 15 ? baseIconBg.red : baseIconBg.amber,
      iconColor: "",
    },
    {
      label: "Conv. Leads",
      value: `${conversionRate.toFixed(1)}%`,
      icon: Target,
      iconBg: baseIconBg.emerald,
      iconColor: "",
    },
  ];

  const renderCard = (kpi: KPIItem) => (
    <div
      key={kpi.label}
      className="card-premium flex flex-col gap-2 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="label-eyebrow truncate">{kpi.label}</p>
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", kpi.iconBg)}>
          <kpi.icon className="h-4 w-4" />
        </div>
      </div>
      {isLoading ? (
        <Skeleton className="h-8 w-28" />
      ) : (
        <p className="stat-value-lg truncate">{kpi.value}</p>
      )}
      {kpi.trend && !isLoading && (
        <div
          className={cn(
            "flex items-center gap-1 text-xs font-medium",
            kpi.trendUp ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400",
          )}
        >
          {kpi.trendUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          <span className="tabular-nums">{kpi.trend}</span>
          <span className="text-muted-foreground">vs período anterior</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {financialKPIs.map(renderCard)}
      </div>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        {operationalKPIs.map(renderCard)}
      </div>
    </div>
  );
}
