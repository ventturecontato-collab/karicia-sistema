import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Pill, Eye, Download, User } from "lucide-react";
import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useActiveProfessionals } from "@/hooks/useAppointments";
import {
  useClinicPrescriptions,
  type ClinicPrescription,
  type PrescriptionFilters,
} from "@/hooks/useClinicPrescriptions";
import { buildPeriodRange } from "@/hooks/useDashboardReports";
import {
  downloadPrescriptionPdf,
  type PrescriptionPdfParams,
} from "@/utils/prescriptionPdf";
import { exportPrescriptionsCsv } from "@/utils/exportPrescriptionsCsv";
import PrescriptionPreviewDialog from "@/components/consultas/PrescriptionPreviewDialog";
import type { DataTableColumn, RowAction, StatusTone } from "@/components/shared/types";

const PAGE_SIZE = 20;

const STATUS_META: Record<string, { tone: StatusTone; label: string }> = {
  gerada: { tone: "info", label: "Gerada" },
  finalizada: { tone: "success", label: "Finalizada" },
  rascunho: { tone: "neutral", label: "Rascunho" },
};

const PERIODS = [
  { value: "all", label: "Todo o período" },
  { value: "today", label: "Hoje" },
  { value: "week", label: "Esta semana" },
  { value: "month", label: "Este mês" },
];

const PrescriptionsList = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id ?? "";

  const [search, setSearch] = useState("");
  const [professionalId, setProfessionalId] = useState("todos");
  const [period, setPeriod] = useState("all");
  const [page, setPage] = useState(0);
  const [previewParams, setPreviewParams] = useState<PrescriptionPdfParams | null>(null);
  const [previewName, setPreviewName] = useState<string>("");

  const { data: professionals = [] } = useActiveProfessionals();

  const filters: PrescriptionFilters = useMemo(() => {
    const f: PrescriptionFilters = {
      search: search || undefined,
      professionalId: professionalId === "todos" ? undefined : professionalId,
    };
    if (period !== "all") {
      const { start, end } = buildPeriodRange(period as "today" | "week" | "month", 1);
      f.dateFrom = start.toISOString();
      f.dateTo = end.toISOString().slice(0, 10);
    }
    return f;
  }, [search, professionalId, period]);

  const { data: rows = [], isLoading } = useClinicPrescriptions(filters);

  // Paginação client-side (o hook traz tudo já filtrado).
  const totalCount = rows.length;
  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Dados da clínica p/ cabeçalho do PDF (1 fetch, cacheado).
  const { data: clinic } = useQuery({
    queryKey: ["clinic-basic", clinicId],
    enabled: !!clinicId,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("clinics")
        .select("name, address, phone, email, cnpj")
        .eq("id", clinicId)
        .single();
      return data;
    },
  });

  const buildParams = (p: ClinicPrescription): PrescriptionPdfParams => ({
    clinic: clinic ?? null,
    professional: p.professional
      ? { name: p.professional.name, specialty: p.professional.specialty }
      : null,
    patient: {
      name: p.patient?.full_name ?? "—",
      cpf: p.patient?.cpf,
      dob: p.patient?.date_of_birth,
    },
    medications: p.medications,
    generalNotes: p.general_notes,
  });

  const columns: DataTableColumn<ClinicPrescription>[] = [
    {
      key: "paciente",
      header: "Paciente",
      render: (p) => (
        <span className="font-medium text-foreground">{p.patient?.full_name ?? "—"}</span>
      ),
    },
    {
      key: "profissional",
      header: "Profissional",
      render: (p) =>
        p.professional ? (
          <div className="min-w-0">
            <span className="block truncate text-sm">{p.professional.name}</span>
            {p.professional.specialty && (
              <span className="block truncate text-xs text-muted-foreground">
                {p.professional.specialty}
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "meds",
      header: "Medicamentos",
      render: (p) => {
        const n = p.medications?.length ?? 0;
        return (
          <span className="text-sm text-muted-foreground">
            {n} medicamento{n === 1 ? "" : "s"}
          </span>
        );
      },
    },
    {
      key: "data",
      header: "Data",
      render: (p) => (
        <span className="text-sm tabular-nums">
          {p.created_at ? format(new Date(p.created_at), "dd/MM/yyyy") : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (p) => {
        const meta = STATUS_META[p.status];
        return <StatusBadge tone={meta?.tone} label={meta?.label ?? p.status} />;
      },
    },
  ];

  const rowActions: RowAction<ClinicPrescription>[] = [
    {
      label: "Visualizar",
      icon: Eye,
      onClick: (p) => {
        setPreviewParams(buildParams(p));
        setPreviewName(p.patient?.full_name ?? "paciente");
      },
    },
    {
      label: "Baixar PDF",
      icon: Download,
      onClick: (p) => downloadPrescriptionPdf(buildParams(p), p.patient?.full_name ?? "paciente"),
    },
    {
      label: "Ver ficha do paciente",
      icon: User,
      onClick: (p) => p.patient_id && navigate(`/pacientes/${p.patient_id}?tab=prescricoes`),
      hidden: (p) => !p.patient_id,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Filtros: profissional + período (busca fica na toolbar do DataTable) */}
      <div className="flex flex-wrap gap-2">
        <Select
          value={professionalId}
          onValueChange={(v) => {
            setProfessionalId(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[210px]">
            <SelectValue placeholder="Profissional" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os profissionais</SelectItem>
            {professionals.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={period}
          onValueChange={(v) => {
            setPeriod(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={pageRows}
        columns={columns}
        getRowId={(p) => p.id}
        title="Atestados e prescrições"
        count={totalCount}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(0);
        }}
        searchPlaceholder="Buscar por paciente ou profissional..."
        onExport={() => exportPrescriptionsCsv(rows)}
        rowActions={rowActions}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={totalCount}
        onPageChange={setPage}
        emptyIcon={Pill}
        emptyTitle="Nenhuma prescrição encontrada"
        emptyDescription="As prescrições emitidas nos atendimentos aparecem aqui."
      />

      <PrescriptionPreviewDialog
        open={!!previewParams}
        onOpenChange={(o) => {
          if (!o) setPreviewParams(null);
        }}
        params={previewParams}
        patientName={previewName}
      />
    </div>
  );
};

export default PrescriptionsList;
