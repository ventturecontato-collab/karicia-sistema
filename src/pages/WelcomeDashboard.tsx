import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, parseISO, differenceInHours } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  CalendarDays,
  TrendingUp,
  UserPlus,
  Bell,
  Clock,
  Flame,
  CheckCircle2,
  ArrowRight,
  Stethoscope,
  ChevronRight,
} from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import { useConsultations, CONSULTATION_STATUS_CONFIG } from "@/hooks/useConsultations";
import { useLeads } from "@/hooks/useLeads";
import { useWelcomeMetrics, type WelcomePeriod, type WelcomeMetrics } from "@/hooks/useWelcomeMetrics";

import { StatCard } from "@/components/shared/StatCard";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const greetingFor = (hour: number) => {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
};

const firstNameOf = (fullName: string | null | undefined) => {
  if (!fullName) return "";
  const trimmed = fullName.trim();
  const space = trimmed.indexOf(" ");
  return space === -1 ? trimmed : trimmed.slice(0, space);
};

const HOT_LEAD_THRESHOLD = 80;
const STALE_LEAD_HOURS = 1;

const WelcomeDashboard = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const now = new Date();

  const greeting = greetingFor(now.getHours());
  const firstName = firstNameOf(profile?.full_name);
  const dateLabel = format(now, "EEEE, d 'de' MMMM", { locale: ptBR });
  const dateLabelCapitalized = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  const [period, setPeriod] = useState<WelcomePeriod>("today");

  const {
    data: metrics,
    isLoading: metricsLoading,
    isError: metricsError,
  } = useWelcomeMetrics(period);
  const { data: todayConsultations } = useConsultations({ quickFilter: "today", pageSize: 100 });
  const { data: leadsResponse } = useLeads({ pageSize: 100 });

  const todayList = todayConsultations?.data ?? [];
  const leads = leadsResponse?.data ?? [];

  const { hotLeadsCount, pendingTodayCount, finishedTodayCount, finishedRevenue, upcomingFive } =
    useMemo(() => {
      const hotLeads = leads.filter((l) => {
        if ((l.lead_score ?? 0) < HOT_LEAD_THRESHOLD) return false;
        if (!l.last_interaction_at) return true;
        const hours = differenceInHours(now, parseISO(l.last_interaction_at));
        return hours >= STALE_LEAD_HOURS;
      });

      const pendingToday = todayList.filter(
        (c) => c.status === "pendente" || c.status === "confirmada"
      );

      const finishedToday = todayList.filter((c) => c.status === "finalizada");
      const revenueToday = finishedToday.reduce((sum, c) => sum + (c.value ?? 0), 0);

      const upcoming = todayList
        .filter((c) => {
          if (!c.appointment?.date) return false;
          const apptDate = parseISO(c.appointment.date);
          return apptDate >= now && (c.status === "pendente" || c.status === "confirmada" || c.status === "em_atendimento");
        })
        .sort((a, b) => {
          const da = a.appointment?.date ?? "";
          const db = b.appointment?.date ?? "";
          return da.localeCompare(db);
        })
        .slice(0, 5);

      return {
        hotLeadsCount: hotLeads.length,
        pendingTodayCount: pendingToday.length,
        finishedTodayCount: finishedToday.length,
        finishedRevenue: revenueToday,
        upcomingFive: upcoming,
      };
    }, [leads, todayList, now]);

  const isToday = period === "today";

  const consultasLabel = isToday ? "Consultas hoje" : "Consultas no mês";
  const leadsLabel = isToday ? "Novos leads hoje" : "Novos leads no mês";
  const conversionLabel = isToday ? "Conversão (hoje)" : "Conversão (mês)";
  const responseTimeLabel = isToday ? "Tempo de resposta hoje" : "Tempo de resposta no mês";

  const formatDelta = (value: number, suffix?: string) => {
    if (value === 0) return undefined;
    const sign = value > 0 ? "+" : "";
    return `${sign}${value}${suffix ?? ""}${isToday ? " vs ontem" : " vs mês passado"}`;
  };

  const conversionTrendLabel =
    metrics && metrics.leadsNewCount > 0
      ? `${metrics.leadsConvertedCount}/${metrics.leadsNewCount} leads`
      : undefined;

  const formatResponseTime = (min: number | null) => {
    if (min == null) return "—";
    if (min < 1) return "<1min";
    if (min < 60) return `${Math.round(min)}min`;
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
  };

  const formatResponseTrend = (m: WelcomeMetrics | undefined) => {
    if (!m || m.responseTimeMin == null) return undefined;
    if (m.responseTimeTrend == null || m.responseTimeTrend === 0) {
      return `${m.responseTimeSampleSize} ${m.responseTimeSampleSize === 1 ? "lead" : "leads"}`;
    }
    const better = m.responseTimeTrend < 0;
    const arrow = better ? "↓" : "↑";
    const abs = Math.abs(m.responseTimeTrend);
    const formatted = abs < 60 ? `${Math.round(abs)}min` : `${(abs / 60).toFixed(1)}h`;
    return `${arrow} ${formatted} ${isToday ? "vs ontem" : "vs mês passado"}`;
  };

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      {/* Hero saudacao */}
      <section className="bg-fade-primary rounded-2xl border border-border/50 p-6 sm:p-8">
        <p className="label-eyebrow text-primary">{dateLabelCapitalized}</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="subheading-page mt-2 max-w-xl">
          Aqui está o resumo da sua clínica hoje. Acompanhe leads quentes, próximas consultas e o que precisa de atenção.
        </p>
      </section>

      {metricsError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-center text-sm text-destructive">
          Erro ao carregar alguns dados. Recarregue a página para tentar novamente.
        </div>
      )}

      {/* KPIs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="heading-section">Resumo</h2>
          <PeriodToggle value={period} onChange={setPeriod} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metricsLoading || !metrics ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))
          ) : (
            <>
              <StatCard
                variant="glass"
                label={consultasLabel}
                value={String(metrics.consultasCount)}
                trend={formatDelta(metrics.consultasTrend)}
                icon={<CalendarDays className="h-5 w-5" />}
              />
              <StatCard
                variant="glass"
                label={leadsLabel}
                value={String(metrics.leadsNewCount)}
                trend={formatDelta(metrics.leadsNewTrend)}
                icon={<UserPlus className="h-5 w-5" />}
              />
              <StatCard
                variant="glass"
                label={conversionLabel}
                value={`${metrics.conversionRate.toFixed(metrics.conversionRate % 1 === 0 ? 0 : 1)}%`}
                trend={conversionTrendLabel}
                icon={<TrendingUp className="h-5 w-5" />}
              />
              <StatCard
                variant="glass"
                label={responseTimeLabel}
                value={formatResponseTime(metrics.responseTimeMin)}
                trend={formatResponseTrend(metrics)}
                icon={<Clock className="h-5 w-5" />}
              />
            </>
          )}
        </div>
      </section>

      {/* Callouts pasteis - fila de atencao */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <CalloutCard
          variant="lavender"
          eyebrow="Requer atenção imediata"
          icon={<Flame className="h-5 w-5" />}
          value={hotLeadsCount}
          description={
            hotLeadsCount === 0
              ? "Nenhum lead quente esperando resposta agora."
              : `${hotLeadsCount === 1 ? "Lead quente" : "Leads quentes"} (score ≥ 80) sem interação há mais de 1h.`
          }
          ctaLabel="Abrir CRM"
          onCta={() => navigate("/crm")}
        />
        <CalloutCard
          variant="sky"
          eyebrow="Notificações do sistema"
          icon={<Bell className="h-5 w-5" />}
          value={pendingTodayCount}
          description={
            pendingTodayCount === 0
              ? "Sem consultas pendentes para hoje."
              : `${pendingTodayCount === 1 ? "Consulta" : "Consultas"} de hoje aguardando confirmação ou início.`
          }
          ctaLabel="Abrir agenda"
          onCta={() => navigate("/agenda")}
        />
        <CalloutCard
          variant="mint"
          eyebrow="Concluídos hoje"
          icon={<CheckCircle2 className="h-5 w-5" />}
          value={finishedTodayCount}
          description={
            finishedTodayCount === 0
              ? "Nenhum atendimento finalizado por enquanto."
              : `${formatCurrency(finishedRevenue)} faturados em consultas finalizadas hoje.`
          }
          ctaLabel="Ver consultas"
          onCta={() => navigate("/consultas")}
        />
      </section>

      {/* Proximas consultas */}
      <section className="card-premium p-5 sm:p-6">
        <SectionHeader
          title="Próximas consultas"
          description="As 5 próximas do dia que ainda não foram concluídas."
          action={
            <Button variant="ghost" size="sm" className="gap-1" onClick={() => navigate("/consultas")}>
              Ver todas
              <ArrowRight className="h-4 w-4" />
            </Button>
          }
          className="mb-4"
        />

        {upcomingFive.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="Sem próximas consultas"
            description="Você não tem consultas pendentes para o restante do dia."
          />
        ) : (
          <ul className="divide-y divide-border/60">
            {upcomingFive.map((c) => {
              const apptDate = c.appointment?.date ? parseISO(c.appointment.date) : null;
              const statusConfig =
                CONSULTATION_STATUS_CONFIG[c.status] || CONSULTATION_STATUS_CONFIG.pendente;
              const isLive = c.status === "em_atendimento";
              const target = isLive
                ? `/consultas/${c.id}/atender`
                : `/consultas/${c.id}`;

              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => navigate(target)}
                    className="group flex w-full items-center gap-4 rounded-lg py-3 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    aria-label={`Abrir consulta de ${c.patient?.full_name ?? "paciente"}${apptDate ? ` às ${format(apptDate, "HH:mm")}` : ""}`}
                  >
                    <div className="w-16 shrink-0 pl-1">
                      <p className="stat-value-lg leading-none">
                        {apptDate ? format(apptDate, "HH:mm") : "—"}
                      </p>
                      {apptDate && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {format(apptDate, "dd 'de' MMM", { locale: ptBR })}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="heading-card truncate">
                        {c.patient?.full_name ?? "Paciente"}
                      </p>
                      <p className="body-muted truncate text-xs">
                        <span className="truncate">
                          {c.professional?.name ?? "Profissional não atribuído"}
                        </span>
                        {c.appointment?.duration_minutes
                          ? ` · ${c.appointment.duration_minutes}min`
                          : ""}
                      </p>
                    </div>

                    <Badge
                      className={cn(
                        "hidden border-0 text-[10px] font-semibold uppercase tracking-wide sm:inline-flex",
                        statusConfig.bgClass
                      )}
                    >
                      {isLive && (
                        <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                      )}
                      {statusConfig.label}
                    </Badge>

                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                      aria-hidden
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

interface PeriodToggleProps {
  value: WelcomePeriod;
  onChange: (next: WelcomePeriod) => void;
}

const PeriodToggle = ({ value, onChange }: PeriodToggleProps) => {
  const options: { id: WelcomePeriod; label: string }[] = [
    { id: "today", label: "Hoje" },
    { id: "month", label: "Este mês" },
  ];
  return (
    <div
      role="tablist"
      aria-label="Período do resumo"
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

interface CalloutCardProps {
  variant: "lavender" | "sky" | "mint" | "peach";
  eyebrow: string;
  icon: React.ReactNode;
  value: number;
  description: string;
  ctaLabel: string;
  onCta: () => void;
}

const CalloutCard = ({
  variant,
  eyebrow,
  icon,
  value,
  description,
  ctaLabel,
  onCta,
}: CalloutCardProps) => {
  const variantClass =
    variant === "lavender"
      ? "callout-lavender"
      : variant === "sky"
      ? "callout-sky"
      : variant === "mint"
      ? "callout-mint"
      : "callout-peach";

  return (
    <div className={cn(variantClass, "flex min-h-[12rem] flex-col gap-3")}>
      <div className="flex items-center justify-between gap-2">
        <span className="label-eyebrow text-current opacity-80">{eyebrow}</span>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-current/15 text-current">
          {icon}
        </span>
      </div>
      <p className="font-display text-4xl font-bold tracking-tight tabular-nums">
        {value}
      </p>
      <p className="text-sm leading-snug opacity-90">{description}</p>
      <Button
        variant="ghost"
        size="sm"
        className="mt-auto -ml-2 w-fit gap-1 text-current hover:bg-current/15 hover:text-current focus-visible:ring-current/40"
        onClick={onCta}
      >
        {ctaLabel}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
};

export default WelcomeDashboard;
