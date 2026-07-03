import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { UserPlus, Users, Eye, Pencil, MessageCircle, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { usePatients, type PatientRow } from "@/hooks/usePatients";
import { useDebounce } from "@/hooks/useDebounce";
import PatientFormDialog from "@/components/patients/PatientFormDialog";
import PatientAvatar from "@/components/patients/PatientAvatar";
import BirthdayList from "@/components/patients/BirthdayList";
import FrequencyList from "@/components/patients/FrequencyList";
import DocumentsList from "@/components/patients/DocumentsList";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCPF, formatPhone } from "@/utils/formatters";
import { waMeUrl } from "@/lib/whatsapp";
import { exportPatientsCsv } from "@/utils/exportPatientsCsv";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const PAGE_SIZE = 20;

const Pacientes = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [insuranceFilter, setInsuranceFilter] = useState("todos");
  const [sortBy, setSortBy] = useState("recent");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PatientRow | null>(null);
  const [page, setPage] = useState(0);

  const view = searchParams.get("tab") ?? searchParams.get("view") ?? "lista";
  const setView = (v: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete("view");
    if (v === "lista") next.delete("tab");
    else next.set("tab", v);
    setSearchParams(next, { replace: true });
  };

  const debouncedSearch = useDebounce(search);
  const { data: result, isLoading } = usePatients(
    debouncedSearch,
    statusFilter,
    insuranceFilter,
    sortBy,
    page,
    PAGE_SIZE,
  );
  const patients = result?.data ?? [];
  const totalCount = result?.count ?? 0;

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, statusFilter, insuranceFilter, sortBy]);

  const openWhatsApp = (p: PatientRow) => {
    const url = waMeUrl(p.phone);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const columns: DataTableColumn<PatientRow>[] = [
    {
      key: "nome",
      header: "Nome",
      render: (p) => {
        const wa = waMeUrl(p.phone);
        return (
          <div className="flex items-center gap-3">
            <PatientAvatar
              patientId={p.id}
              clinicId={p.clinic_id}
              photoUrl={p.photo_url ?? null}
              fullName={p.full_name}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium text-foreground">{p.full_name}</span>
                {wa && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(wa, "_blank", "noopener,noreferrer");
                    }}
                    aria-label="Enviar WhatsApp"
                    className="text-emerald-500 transition-colors hover:text-emerald-600"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {p.cpf && (
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatCPF(p.cpf)}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "telefone",
      header: "Telefone",
      render: (p) =>
        p.phone ? (
          <span className="text-sm tabular-nums">{formatPhone(p.phone)}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "cidade",
      header: "Cidade",
      render: (p) =>
        p.city ? (
          <span className="text-sm text-muted-foreground">
            {p.city}
            {p.state ? `/${p.state}` : ""}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "plano",
      header: "Plano",
      render: (p) =>
        p.insurance_name ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Shield className="h-3.5 w-3.5 text-primary" />
            <span className="truncate">{p.insurance_name}</span>
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (p) => <StatusBadge status={p.status} />,
    },
  ];

  const rowActions: RowAction<PatientRow>[] = [
    { label: "Ver ficha", icon: Eye, onClick: (p) => navigate(`/pacientes/${p.id}`) },
    {
      label: "Editar",
      icon: Pencil,
      onClick: (p) => {
        setEditing(p);
        setFormOpen(true);
      },
    },
    {
      label: "Enviar WhatsApp",
      icon: MessageCircle,
      onClick: openWhatsApp,
      hidden: (p) => !waMeUrl(p.phone),
    },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Pacientes</h1>
          <p className="text-sm text-muted-foreground">
            {totalCount} {totalCount === 1 ? "paciente" : "pacientes"} na clínica
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="gap-2"
        >
          <UserPlus className="h-4 w-4" /> Novo Paciente
        </Button>
      </div>

      {/* Abas: Lista / Aniversariantes / Frequência / Documentos (navegação via painel de 2º nível) */}
      <Tabs value={view} onValueChange={setView} className="space-y-4">
        {/* ── Lista ── */}
        <TabsContent value="lista" className="mt-0 space-y-4">
          {/* Filtros (status / plano / ordenação) */}
          <div className="flex flex-wrap gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="ativo">Ativos</SelectItem>
                <SelectItem value="inativo">Inativos</SelectItem>
              </SelectContent>
            </Select>
            <Select value={insuranceFilter} onValueChange={setInsuranceFilter}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder="Plano de Saúde" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Plano: todos</SelectItem>
                <SelectItem value="sim">Com plano</SelectItem>
                <SelectItem value="nao">Sem plano</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-full sm:w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Mais recente</SelectItem>
                <SelectItem value="name_asc">Nome A-Z</SelectItem>
                <SelectItem value="name_desc">Nome Z-A</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Tabela */}
          <DataTable
            data={patients}
            columns={columns}
            getRowId={(p) => p.id}
            isLoading={isLoading}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar por nome, CPF ou telefone..."
            onExport={() => exportPatientsCsv(patients)}
            rowActions={rowActions}
            onRowClick={(p) => navigate(`/pacientes/${p.id}`)}
            page={page}
            pageSize={PAGE_SIZE}
            totalCount={totalCount}
            onPageChange={setPage}
            emptyIcon={Users}
            emptyTitle="Nenhum paciente encontrado"
            emptyDescription="Cadastre o primeiro paciente ou ajuste a busca."
            emptyAction={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
                className="gap-2"
              >
                <UserPlus className="h-4 w-4" /> Cadastrar paciente
              </Button>
            }
          />
        </TabsContent>

        {/* ── Aniversariantes ── */}
        <TabsContent value="aniversariantes" className="mt-0">
          <BirthdayList />
        </TabsContent>

        {/* ── Frequência ── */}
        <TabsContent value="frequencia" className="mt-0">
          <FrequencyList />
        </TabsContent>

        {/* ── Documentos (CliniDocs — lista clínica de assinaturas) ── */}
        <TabsContent value="documentos" className="mt-0">
          <DocumentsList />
        </TabsContent>
      </Tabs>

      <PatientFormDialog
        open={formOpen}
        onOpenChange={(o) => {
          setFormOpen(o);
          if (!o) setEditing(null);
        }}
        patient={editing}
      />
    </div>
  );
};

export default Pacientes;
