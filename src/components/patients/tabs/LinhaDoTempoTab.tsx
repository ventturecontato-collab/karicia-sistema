import { useMemo, useState } from "react";
import {
  Stethoscope,
  CalendarClock,
  DollarSign,
  FlaskConical,
  FileText,
  ImageIcon,
  Pill,
  Bell,
  UserPlus,
  History,
  type LucideIcon,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/utils/formatters";
import type { PatientRow } from "@/hooks/usePatients";
import {
  usePatientTimeline,
  type PatientTimelineEvent,
  type TimelineKind,
} from "@/hooks/usePatientTimeline";

/** Ícone + cor (tokens nossos) por categoria de evento. */
const KIND_META: Record<TimelineKind, { icon: LucideIcon; dot: string; ring: string }> = {
  consulta: { icon: Stethoscope, dot: "text-emerald-600", ring: "bg-emerald-50 dark:bg-emerald-950/40" },
  agendamento: { icon: CalendarClock, dot: "text-blue-600", ring: "bg-blue-50 dark:bg-blue-950/40" },
  financeiro: { icon: DollarSign, dot: "text-primary", ring: "bg-primary/10" },
  exame: { icon: FlaskConical, dot: "text-violet-600", ring: "bg-violet-50 dark:bg-violet-950/40" },
  documento: { icon: FileText, dot: "text-amber-600", ring: "bg-amber-50 dark:bg-amber-950/40" },
  foto: { icon: ImageIcon, dot: "text-pink-600", ring: "bg-pink-50 dark:bg-pink-950/40" },
  prescricao: { icon: Pill, dot: "text-cyan-600", ring: "bg-cyan-50 dark:bg-cyan-950/40" },
  recall: { icon: Bell, dot: "text-rose-600", ring: "bg-rose-50 dark:bg-rose-950/40" },
  cadastro: { icon: UserPlus, dot: "text-muted-foreground", ring: "bg-muted" },
};

const FILTERS: { value: string; label: string }[] = [
  { value: "todos", label: "Todos os eventos" },
  { value: "consulta", label: "Consultas" },
  { value: "agendamento", label: "Agendamentos" },
  { value: "financeiro", label: "Financeiro" },
  { value: "exame", label: "Exames" },
  { value: "documento", label: "Documentos" },
  { value: "foto", label: "Fotos" },
  { value: "prescricao", label: "Prescrições" },
  { value: "recall", label: "Retornos" },
];

const EventRow = ({ event, last }: { event: PatientTimelineEvent; last: boolean }) => {
  const meta = KIND_META[event.kind];
  const Icon = meta.icon;
  return (
    <div className="flex gap-3">
      {/* Trilho + nó */}
      <div className="flex flex-col items-center">
        <div className={cn("flex h-9 w-9 items-center justify-center rounded-full", meta.ring)}>
          <Icon className={cn("h-4 w-4", meta.dot)} />
        </div>
        {!last && <div className="w-px flex-1 bg-border" />}
      </div>

      {/* Conteúdo */}
      <div className="min-w-0 flex-1 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">{event.title}</span>
          {event.status && <StatusBadge status={event.status} />}
          {event.amount != null && (
            <span
              className={cn(
                "text-sm font-semibold tabular-nums",
                event.flow === "out" ? "text-red-600" : "text-emerald-600",
              )}
            >
              {event.flow === "out" ? "−" : "+"}
              {formatCurrency(Math.abs(event.amount))}
            </span>
          )}
        </div>
        {event.description && (
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{event.description}</p>
        )}
        <p className="mt-0.5 text-xs text-muted-foreground">
          {format(parseISO(event.date), "dd 'de' MMM 'de' yyyy", { locale: ptBR })}
        </p>
      </div>
    </div>
  );
};

const LinhaDoTempoTab = ({ patient }: { patient: PatientRow }) => {
  const { data: events = [], isLoading } = usePatientTimeline(patient.id, patient.created_at);
  const [filter, setFilter] = useState("todos");

  const filtered = useMemo(
    () => (filter === "todos" ? events : events.filter((e) => e.kind === filter)),
    [events, filter],
  );

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-display font-semibold">Linha do tempo</h3>
          {!isLoading && (
            <span className="text-sm text-muted-foreground">
              {events.length} evento{events.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-full sm:w-[190px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-2 pb-4">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <History className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            {events.length === 0
              ? "Nenhum evento no histórico ainda."
              : "Nenhum evento deste tipo."}
          </p>
        </div>
      ) : (
        <div className="space-y-0">
          {filtered.map((event, i) => (
            <EventRow key={event.id} event={event} last={i === filtered.length - 1} />
          ))}
        </div>
      )}
    </div>
  );
};

export default LinhaDoTempoTab;
