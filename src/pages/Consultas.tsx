import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, CalendarDays, Download, LayoutGrid, Table as TableIcon } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useActiveProfessionals } from "@/hooks/useAppointments";
import {
  useConsultations,
  useStartAttendance,
  type ConsultationFilters,
} from "@/hooks/useConsultations";
import ConsultaFilters from "@/components/consultas/ConsultaFilters";
import ConsultaCard from "@/components/consultas/ConsultaCard";
import ConsultaTable from "@/components/consultas/ConsultaTable";
import NovaConsultaDialog from "@/components/consultas/NovaConsultaDialog";
import PrescriptionsList from "@/components/consultas/PrescriptionsList";
import PaginationControls from "@/components/shared/PaginationControls";
import { exportConsultationsCsv } from "@/utils/exportConsultationsCsv";

const Consultas = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<ConsultationFilters>({});
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [page, setPage] = useState(0);

  const view = searchParams.get("tab") ?? searchParams.get("view") ?? "consultas";
  const setView = (v: string) => {
    const next = new URLSearchParams(searchParams);
    next.delete("view");
    if (v === "consultas") next.delete("tab");
    else next.set("tab", v);
    setSearchParams(next, { replace: true });
  };

  const paginatedFilters = { ...filters, page, pageSize: 20 };
  const { data: result, isLoading, isError, refetch } = useConsultations(paginatedFilters);
  const consultations = result?.data ?? [];
  const totalCount = result?.count ?? 0;
  const { data: professionals = [] } = useActiveProfessionals();
  const startAttendance = useStartAttendance();

  useEffect(() => { setPage(0); }, [filters]);

  const handleStartAttendance = (id: string) => {
    startAttendance.mutate(id, {
      onSuccess: () => navigate(`/consultas/${id}/atender`),
    });
  };

  // Group consultations by date for card view
  const grouped = consultations.reduce<Record<string, typeof consultations>>((acc, c) => {
    const dateKey = c.appointment?.date ? format(parseISO(c.appointment.date), "yyyy-MM-dd") : "sem-data";
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(c);
    return acc;
  }, {});

  const sortedDates = Object.keys(grouped).sort((a, b) => (a > b ? -1 : 1));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Atendimentos</h1>
          <p className="text-sm text-muted-foreground">
            Consultas, prescrições e documentos clínicos
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/agenda")}>
            <CalendarDays className="h-4 w-4" />
            Ver Agenda
          </Button>
          <Button className="gap-1.5" onClick={() => setShowNewDialog(true)}>
            <Plus className="h-4 w-4" />
            Nova Consulta
          </Button>
        </div>
      </div>

      <Tabs value={view} onValueChange={setView} className="space-y-4">
        {/* ── Consultas (listagem de atendimentos) ── */}
        <TabsContent value="consultas" className="mt-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{totalCount} consulta(s)</p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => exportConsultationsCsv(consultations)}
                disabled={consultations.length === 0}
              >
                <Download className="h-4 w-4" />
                Exportar
              </Button>
              <div className="flex rounded-lg border p-0.5">
                <Button
                  variant={viewMode === "cards" ? "secondary" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setViewMode("cards")}
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "table" ? "secondary" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setViewMode("table")}
                >
                  <TableIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Filters */}
          <ConsultaFilters
            filters={filters}
            onFiltersChange={setFilters}
            professionals={professionals.map((p) => ({ id: p.id, name: p.name }))}
          />

          {/* Loading */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          )}

          {/* Error */}
          {!isLoading && isError && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-muted-foreground mb-4">Erro ao carregar consultas.</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar Novamente</Button>
            </div>
          )}

          {/* Content */}
          {!isLoading && !isError && viewMode === "table" && (
            <ConsultaTable consultations={consultations} onStartAttendance={handleStartAttendance} />
          )}

          {!isLoading && !isError && viewMode === "cards" && (
            <div className="space-y-8">
              {consultations.length === 0 && (
                <div className="rounded-xl border bg-card p-12 text-center">
                  <p className="text-muted-foreground">Nenhuma consulta encontrada</p>
                  <Button className="mt-4" onClick={() => setShowNewDialog(true)}>
                    Agendar Primeira Consulta
                  </Button>
                </div>
              )}

              {sortedDates.map((dateKey) => {
                const dateLabel =
                  dateKey === "sem-data"
                    ? "Sem data"
                    : format(parseISO(dateKey), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
                return (
                  <div key={dateKey}>
                    <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                      {dateLabel}
                    </h2>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {grouped[dateKey].map((c) => (
                        <ConsultaCard key={c.id} consultation={c} onStartAttendance={handleStartAttendance} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <PaginationControls page={page} pageSize={20} totalCount={totalCount} onPageChange={setPage} />
        </TabsContent>

        {/* ── Prescrições (cross-paciente) ── */}
        <TabsContent value="prescricoes" className="mt-0">
          <PrescriptionsList />
        </TabsContent>
      </Tabs>

      <NovaConsultaDialog open={showNewDialog} onOpenChange={setShowNewDialog} />
    </div>
  );
};

export default Consultas;
