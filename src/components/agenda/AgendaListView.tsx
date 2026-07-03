import { useMemo } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarClock, Eye, CheckCircle, Play, CheckCheck } from "lucide-react";

import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  KIND_LABELS,
  useUpdateAppointmentStatus,
  type AppointmentWithDetails,
} from "@/hooks/useAppointments";
import type { DataTableColumn, RowAction, StatusTone } from "@/components/shared/types";

/** Status interno da agenda → tom do StatusBadge da Fase 0. */
const STATUS_TONE: Record<string, StatusTone> = {
  agendada: "info",
  confirmada: "success",
  em_atendimento: "warning",
  realizada: "neutral",
  cancelada: "danger",
};

/** Ordem fixa de exibição do resumo por status. */
const SUMMARY_ORDER = ["agendada", "confirmada", "em_atendimento", "realizada", "cancelada"];

interface Props {
  appointments: AppointmentWithDetails[];
  isLoading: boolean;
  onSelectAppointment: (appt: AppointmentWithDetails) => void;
  onExport?: () => void;
}

/**
 * Visão "Lista / Relatório" da Agenda (ref: 04-Agenda_Relatorio-Agendamentos →
 * tokens nossos). Resumo por status colorido + DataTable com borda lateral por
 * status, badge e menu ⋮ de ações rápidas. Consome os componentes da Fase 0.
 */
export function AgendaListView({
  appointments,
  isLoading,
  onSelectAppointment,
  onExport,
}: Props) {
  const updateStatus = useUpdateAppointmentStatus();

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of appointments) counts[a.status] = (counts[a.status] || 0) + 1;
    return counts;
  }, [appointments]);

  const columns: DataTableColumn<AppointmentWithDetails>[] = [
    {
      key: "patient",
      header: "Paciente",
      render: (a) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">
            {a.patient?.full_name ?? a.title ?? "—"}
          </p>
          {a.reason ? (
            <p className="truncate text-xs text-muted-foreground">{a.reason}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "professional",
      header: "Profissional",
      render: (a) =>
        a.professional ? (
          <span className="inline-flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-inset ring-black/5"
              style={{ backgroundColor: a.professional.color_hex ?? "#94a3b8" }}
            />
            <span className="truncate text-sm">{a.professional.name}</span>
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "datetime",
      header: "Data / Hora",
      render: (a) => {
        const d = new Date(a.date);
        return (
          <div className="whitespace-nowrap text-sm">
            <span className="font-medium text-foreground">
              {format(d, "dd/MM/yyyy", { locale: ptBR })}
            </span>
            <span className="ml-1.5 text-muted-foreground">{format(d, "HH:mm")}</span>
          </div>
        );
      },
    },
    {
      key: "type",
      header: "Tipo",
      render: (a) => {
        // Bloqueio/Lembrete/Evento mostram o rótulo do kind; agendamento mostra o appointment_type.
        const label =
          a.kind && a.kind !== "appointment"
            ? KIND_LABELS[a.kind]
            : a.appointment_type ?? a.type;
        return label ? (
          <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {label}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (a) => (
        <StatusBadge
          dot
          tone={STATUS_TONE[a.status] ?? "neutral"}
          label={STATUS_LABELS[a.status] ?? a.status}
        />
      ),
    },
  ];

  const rowActions: RowAction<AppointmentWithDetails>[] = [
    { label: "Ver detalhes", icon: Eye, onClick: (a) => onSelectAppointment(a) },
    {
      label: "Confirmar",
      icon: CheckCircle,
      onClick: (a) =>
        updateStatus.mutate({ id: a.id, fromStatus: a.status, toStatus: "confirmada" }),
      hidden: (a) => a.status !== "agendada",
    },
    {
      label: "Iniciar atendimento",
      icon: Play,
      onClick: (a) =>
        updateStatus.mutate({ id: a.id, fromStatus: a.status, toStatus: "em_atendimento" }),
      hidden: (a) => !["agendada", "confirmada"].includes(a.status),
    },
    {
      label: "Concluir",
      icon: CheckCheck,
      onClick: (a) =>
        updateStatus.mutate({ id: a.id, fromStatus: a.status, toStatus: "realizada" }),
      hidden: (a) => a.status !== "em_atendimento",
    },
  ];

  return (
    <div className="card-premium p-4 sm:p-5">
      {/* Resumo por status — números na cor do status */}
      <div className="mb-4 flex flex-wrap gap-x-8 gap-y-3 border-b border-border/60 pb-4">
        {SUMMARY_ORDER.map((status) => (
          <div key={status} className="min-w-[88px]">
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: STATUS_COLORS[status] }}
              />
              <span className="text-xs text-muted-foreground">
                {STATUS_LABELS[status] ?? status}
              </span>
            </div>
            <p
              className="mt-0.5 font-display text-2xl font-bold tabular-nums"
              style={{ color: (summary[status] ?? 0) > 0 ? STATUS_COLORS[status] : undefined }}
            >
              {summary[status] ?? 0}
            </p>
          </div>
        ))}
      </div>

      <DataTable
        bare
        data={appointments}
        columns={columns}
        getRowId={(a) => a.id}
        count={appointments.length}
        isLoading={isLoading}
        onRowClick={onSelectAppointment}
        rowActions={rowActions}
        rowAccent={(a) => STATUS_COLORS[a.status]}
        onExport={onExport}
        emptyIcon={CalendarClock}
        emptyTitle="Nenhum agendamento no período"
        emptyDescription="Ajuste o período ou os filtros para ver os agendamentos."
      />
    </div>
  );
}

export default AgendaListView;
