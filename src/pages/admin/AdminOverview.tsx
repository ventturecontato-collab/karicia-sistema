import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, parseISO, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Building2,
  TrendingUp,
  ArrowRight,
  Sparkles,
  AlertTriangle,
} from "lucide-react";

import { useAdminMetrics, type AdminPeriod } from "@/hooks/useAdminMetrics";
import { useAdminClinics, type AdminClinicRow } from "@/hooks/useAdminClinics";
import { StatCard } from "@/components/shared/StatCard";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SubscriptionStatusBadge } from "./adminFormatters";

interface PeriodToggleProps {
  value: AdminPeriod;
  onChange: (next: AdminPeriod) => void;
}

const PeriodToggle = ({ value, onChange }: PeriodToggleProps) => {
  const options: { id: AdminPeriod; label: string }[] = [
    { id: "today", label: "Hoje" },
    { id: "month", label: "Este mês" },
  ];
  return (
    <div
      role="tablist"
      aria-label="Período"
      className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};

const formatDelta = (value: number, period: AdminPeriod) => {
  if (value === 0) return undefined;
  const sign = value > 0 ? "+" : "";
  return `${sign}${value} ${period === "today" ? "vs ontem" : "vs mês passado"}`;
};

const AdminOverview = () => {
  const [period, setPeriod] = useState<AdminPeriod>("month");
  const { data: metrics, isLoading: metricsLoading } = useAdminMetrics(period);

  // Para listas de "atenção" e "novos cadastros" pegamos as primeiras clínicas
  const { data: clinicsResp } = useAdminClinics({ pageSize: 50 });
  const allClinics = clinicsResp?.data ?? [];

  const { attentionList, recentList } = useMemo(() => {
    const now = new Date();
    const attention = allClinics
      .filter((c) => {
        const sub = c.subscription;
        if (!sub) return false;
        if (sub.status === "past_due") return true;
        if (sub.status === "trialing" && sub.trial_ends_at) {
          const days = differenceInDays(parseISO(sub.trial_ends_at), now);
          return days >= 0 && days <= 7;
        }
        return false;
      })
      .slice(0, 6);

    const recent = [...allClinics]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 5);

    return { attentionList: attention, recentList: recent };
  }, [allClinics]);

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <PageHeader
        title="Painel da plataforma"
        subtitle="Visão geral de todas as clínicas e assinaturas"
        icon={<Building2 className="h-5 w-5" />}
        action={<PeriodToggle value={period} onChange={setPeriod} />}
      />

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metricsLoading || !metrics ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))
        ) : (
          <>
            <StatCard
              variant="glass"
              label="Total de clínicas"
              value={String(metrics.totalClinics)}
              trend={`${metrics.clinicsActive} ativas · ${metrics.clinicsTrialing} em trial`}
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              variant="glass"
              label="Clínicas ativas"
              value={String(metrics.clinicsActive)}
              trend={`${metrics.clinicsTrialing} em trial`}
              icon={<Sparkles className="h-5 w-5" />}
            />
            <StatCard
              variant="glass"
              label={period === "today" ? "Novas hoje" : "Novas no mês"}
              value={String(metrics.newClinicsCount)}
              trend={formatDelta(metrics.newClinicsTrend, period)}
              icon={<TrendingUp className="h-5 w-5" />}
            />
          </>
        )}
      </section>

      {/* Status breakdown */}
      <section className="grid grid-cols-1 gap-4">
        <div className="card-premium p-5">
          <SectionHeader
            title="Distribuição de assinaturas"
            description="Status atuais das clínicas"
            level={3}
            className="mb-4"
          />
          {metricsLoading || !metrics ? (
            <div className="space-y-2">
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          ) : (
            <ul className="space-y-2 text-sm">
              <StatusRow label="Ativas" value={metrics.clinicsActive} status="active" total={metrics.totalClinics} />
              <StatusRow label="Em trial" value={metrics.clinicsTrialing} status="trialing" total={metrics.totalClinics} />
              <StatusRow label="Suspensas" value={metrics.clinicsCanceled} status="canceled" total={metrics.totalClinics} />
            </ul>
          )}
        </div>
      </section>

      {/* Atenção + Novos cadastros */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-premium p-5">
          <SectionHeader
            title="Requer atenção"
            description="Clínicas atrasadas ou com trial vencendo em ≤7 dias"
            level={3}
            action={<AlertTriangle className="h-5 w-5 text-amber-500" />}
            className="mb-4"
          />
          {attentionList.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma clínica precisa de atenção agora.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {attentionList.map((c) => (
                <ClinicListItem key={c.id} clinic={c} hint="trial-or-overdue" />
              ))}
            </ul>
          )}
        </div>

        <div className="card-premium p-5">
          <SectionHeader
            title="Últimos cadastros"
            description="As 5 clínicas mais recentes"
            level={3}
            action={<Sparkles className="h-5 w-5 text-primary" />}
            className="mb-4"
          />
          {recentList.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem clínicas cadastradas.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {recentList.map((c) => (
                <ClinicListItem key={c.id} clinic={c} hint="created-at" />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};

interface StatusRowProps {
  label: string;
  value: number;
  status: "active" | "trialing" | "past_due" | "pending_payment" | "canceled";
  total: number;
}

const StatusRow = ({ label, value, status, total }: StatusRowProps) => {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <li className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <SubscriptionStatusBadge status={status} />
        <span className="text-sm text-foreground">{label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-display text-base font-semibold tabular-nums text-foreground">
          {value}
        </span>
        <span className="text-xs text-muted-foreground">({pct}%)</span>
      </div>
    </li>
  );
};

interface ClinicListItemProps {
  clinic: AdminClinicRow;
  hint: "trial-or-overdue" | "created-at";
}

const ClinicListItem = ({ clinic, hint }: ClinicListItemProps) => {
  const sub = clinic.subscription;
  const subtitle = (() => {
    if (hint === "created-at") {
      return `Cadastrada em ${format(parseISO(clinic.created_at), "dd/MM/yyyy")}`;
    }
    if (sub?.status === "trialing" && sub.trial_ends_at) {
      const end = parseISO(sub.trial_ends_at);
      const days = differenceInDays(end, new Date());
      return `Trial termina em ${days} ${days === 1 ? "dia" : "dias"} (${format(end, "dd/MM", { locale: ptBR })})`;
    }
    if (sub?.status === "past_due") return "Pagamento atrasado";
    return null;
  })();

  return (
    <li>
      <Link
        to={`/admin/clinicas/${clinic.id}`}
        className="group flex items-center gap-3 py-3 transition-colors hover:bg-muted/40 rounded-lg px-2 -mx-2"
      >
        <div className="min-w-0 flex-1">
          <p className="heading-card truncate">{clinic.name}</p>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <SubscriptionStatusBadge status={sub?.status} />
        <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
};

export default AdminOverview;
