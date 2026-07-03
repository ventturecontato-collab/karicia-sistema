import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, MessageCircle, Eye } from "lucide-react";
import { differenceInCalendarDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { PeriodFilter } from "@/components/shared/PeriodFilter";
import { Label } from "@/components/ui/label";
import PatientAvatar from "@/components/patients/PatientAvatar";
import { useAuth } from "@/hooks/useAuth";
import { usePatientFrequency, type FrequencyPatient } from "@/hooks/usePatientReports";
import { buildPeriodRange } from "@/hooks/useDashboardReports";
import { waMeUrl } from "@/lib/whatsapp";
import type { DataTableColumn, RowAction, PeriodValue } from "@/components/shared/types";

const FrequencyList = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const clinicId = profile?.clinic_id ?? "";
  const [period, setPeriod] = useState<PeriodValue>("month");
  const { start, end } = useMemo(() => buildPeriodRange(period, 1), [period]);
  const { data: rows = [], isLoading } = usePatientFrequency(start, end);

  const openWa = (p: FrequencyPatient) => {
    const url = waMeUrl(p.phone);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const columns: DataTableColumn<FrequencyPatient>[] = useMemo(
    () => [
      {
        key: "nome",
        header: "Paciente",
        render: (p) => (
          <div className="flex items-center gap-3">
            <PatientAvatar
              patientId={p.patient_id}
              clinicId={clinicId}
              photoUrl={p.photo_url}
              fullName={p.full_name}
              size="sm"
            />
            <span className="truncate font-medium text-foreground">{p.full_name}</span>
          </div>
        ),
      },
      {
        key: "visitas",
        header: "Atendimentos",
        render: (p) => (
          <span className="text-sm tabular-nums">
            <span className="font-semibold text-foreground">{p.visit_count}</span>{" "}
            <span className="text-muted-foreground">
              {p.visit_count === 1 ? "atendimento" : "atendimentos"}
            </span>
          </span>
        ),
      },
      {
        key: "ultima",
        header: "Última visita",
        render: (p) =>
          p.last_visit ? (
            <span className="text-sm">
              {format(new Date(p.last_visit), "dd/MM/yyyy", { locale: ptBR })}
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          ),
      },
      {
        key: "recencia",
        header: "Recência",
        align: "right",
        render: (p) => {
          if (!p.last_visit) return <span className="text-sm text-muted-foreground">—</span>;
          const days = differenceInCalendarDays(new Date(), new Date(p.last_visit));
          // Recente ≤30d, atenção 31–90d, inativo >90d.
          const tone = days <= 30 ? "success" : days <= 90 ? "warning" : "danger";
          const label = days === 0 ? "Hoje" : `há ${days} ${days === 1 ? "dia" : "dias"}`;
          return <StatusBadge tone={tone} label={label} />;
        },
      },
    ],
    [clinicId],
  );

  const rowActions: RowAction<FrequencyPatient>[] = [
    { label: "Ver ficha", icon: Eye, onClick: (p) => navigate(`/pacientes/${p.patient_id}`) },
    {
      label: "Enviar WhatsApp",
      icon: MessageCircle,
      onClick: openWa,
      hidden: (p) => !waMeUrl(p.phone),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Label className="text-sm text-muted-foreground">Período da consulta</Label>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>

      <DataTable
        data={rows}
        columns={columns}
        getRowId={(p) => p.patient_id}
        title="Frequência de atendimentos"
        count={rows.length}
        isLoading={isLoading}
        rowActions={rowActions}
        onRowClick={(p) => navigate(`/pacientes/${p.patient_id}`)}
        emptyIcon={Activity}
        emptyTitle="Nenhum atendimento no período"
        emptyDescription="Ajuste o período para ver a frequência dos pacientes."
      />
    </div>
  );
};

export default FrequencyList;
