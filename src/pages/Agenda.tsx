import { useState, useEffect, useCallback, useMemo } from "react";
import type { AdvancedFilters } from "@/components/agenda/AgendaAdvancedFilters";
import {
  format,
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addDays,
  subDays,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
} from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AgendaHeader } from "@/components/agenda/AgendaHeader";
import { DayView } from "@/components/agenda/DayView";
import { WeekView } from "@/components/agenda/WeekView";
import { MonthView } from "@/components/agenda/MonthView";
import { AgendaListView } from "@/components/agenda/AgendaListView";
import { AppointmentFormDialog } from "@/components/agenda/AppointmentFormDialog";
import { AppointmentDetailsSheet } from "@/components/agenda/AppointmentDetailsSheet";
import {
  useAppointments,
  useActiveProfessionals,
  STATUS_LABELS,
  STATUS_COLORS,
  type AppointmentWithDetails,
  type AppointmentKind,
} from "@/hooks/useAppointments";
import { Fab } from "@/components/shared/Fab";
import { CalendarPlus, Ban, Bell, CalendarRange } from "lucide-react";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";

type ViewMode = "day" | "week" | "month" | "list";

const Agenda = () => {
  const isMobile = useIsMobile();

  // Handle Google Calendar OAuth callback
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("gcal") === "connected") {
      toast.success("Google Calendar conectado com sucesso!");
      searchParams.delete("gcal");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    return (localStorage.getItem("agenda-view") as ViewMode) || "week";
  });

  // Force DayView on mobile (week/month grids are too small)
  const effectiveViewMode = isMobile ? "day" : viewMode;
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedProfessionals, setSelectedProfessionals] = useState<string[]>([]);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>(() => {
    try {
      const saved = localStorage.getItem("agenda-filters");
      if (saved) return JSON.parse(saved);
    } catch {}
    return { statuses: [], types: [], patientSearch: "" };
  });
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentWithDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitialDate, setFormInitialDate] = useState<Date | undefined>();
  const [formKind, setFormKind] = useState<AppointmentKind>("appointment");

  const { data: professionals = [] } = useActiveProfessionals();
  const { data: agendaSettings } = useAgendaSettings();
  const weekStartsOn = agendaSettings?.weekStartsOn ?? 1;

  // Persist view mode & filters
  useEffect(() => {
    localStorage.setItem("agenda-view", viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem("agenda-filters", JSON.stringify(advancedFilters));
  }, [advancedFilters]);

  // Date range for query
  const { startDate, endDate } = useMemo(() => {
    if (effectiveViewMode === "day") {
      return {
        startDate: format(startOfDay(currentDate), "yyyy-MM-dd'T'HH:mm:ss"),
        endDate: format(endOfDay(currentDate), "yyyy-MM-dd'T'HH:mm:ss"),
      };
    }
    if (effectiveViewMode === "week" || effectiveViewMode === "list") {
      const ws = startOfWeek(currentDate, { weekStartsOn });
      const we = endOfWeek(currentDate, { weekStartsOn });
      return {
        startDate: format(startOfDay(ws), "yyyy-MM-dd'T'HH:mm:ss"),
        endDate: format(endOfDay(we), "yyyy-MM-dd'T'HH:mm:ss"),
      };
    }
    return {
      startDate: format(startOfDay(startOfMonth(currentDate)), "yyyy-MM-dd'T'HH:mm:ss"),
      endDate: format(endOfDay(endOfMonth(currentDate)), "yyyy-MM-dd'T'HH:mm:ss"),
    };
  }, [currentDate, effectiveViewMode, weekStartsOn]);

  const profFilter = selectedProfessionals.length > 0 ? selectedProfessionals : undefined;
  const advFilters = useMemo(() => {
    const has = advancedFilters.statuses.length > 0 || advancedFilters.types.length > 0 || advancedFilters.patientSearch;
    return has ? advancedFilters : undefined;
  }, [advancedFilters]);
  const { data: appointments = [], isLoading } = useAppointments(startDate, endDate, profFilter, advFilters);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setFormInitialDate(undefined);
        setFormKind("appointment");
        setFormOpen(true);
      }
      if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        setCurrentDate(new Date());
      }
      if (e.key === "Escape") {
        setDetailsOpen(false);
        setFormOpen(false);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (effectiveViewMode === "day") setCurrentDate((d) => subDays(d, 1));
        else if (effectiveViewMode === "week" || effectiveViewMode === "list") setCurrentDate((d) => subWeeks(d, 1));
        else setCurrentDate((d) => subMonths(d, 1));
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (effectiveViewMode === "day") setCurrentDate((d) => addDays(d, 1));
        else if (effectiveViewMode === "week" || effectiveViewMode === "list") setCurrentDate((d) => addWeeks(d, 1));
        else setCurrentDate((d) => addMonths(d, 1));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [effectiveViewMode]);

  const handleSelectAppointment = useCallback((appt: AppointmentWithDetails) => {
    setSelectedAppointment(appt);
    setDetailsOpen(true);
  }, []);

  const handleNewAppointment = useCallback((date?: Date, kind: AppointmentKind = "appointment") => {
    setFormInitialDate(date);
    setFormKind(kind);
    setFormOpen(true);
  }, []);

  // Export da visão Lista → CSV (estilo "Exportar" da Clínica Experts)
  const handleExportList = useCallback(() => {
    if (appointments.length === 0) {
      toast.error("Nenhum agendamento para exportar");
      return;
    }
    const header = ["Paciente", "Profissional", "Data", "Hora", "Tipo", "Status"];
    const rows = appointments.map((a) => {
      const d = new Date(a.date);
      return [
        a.patient?.full_name ?? a.title ?? "",
        a.professional?.name ?? "",
        format(d, "dd/MM/yyyy"),
        format(d, "HH:mm"),
        a.appointment_type ?? a.type ?? "",
        STATUS_LABELS[a.status] ?? a.status,
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `agendamentos_${format(currentDate, "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [appointments, currentDate]);

  // Stats
  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    appointments.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return counts;
  }, [appointments]);

  return (
    <TooltipProvider>
      <div className="space-y-4 animate-fade-in">
        <AgendaHeader
          viewMode={effectiveViewMode}
          onViewModeChange={setViewMode}
          isMobile={isMobile}
          currentDate={currentDate}
          onDateChange={setCurrentDate}
          professionals={professionals}
          selectedProfessionals={selectedProfessionals}
          onProfessionalFilterChange={setSelectedProfessionals}
          onNewAppointment={() => handleNewAppointment()}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={setAdvancedFilters}
        />

        {/* Quick stats - desktop only */}
        {appointments.length > 0 && (
          <div className="hidden md:flex items-center gap-2 text-xs">
            <span className="text-muted-foreground font-medium">
              {appointments.length} agendamento{appointments.length !== 1 ? "s" : ""}
            </span>
            {Object.entries(stats).map(([status, count]) => (
              <Badge
                key={status}
                variant="outline"
                className="text-[10px] h-5 gap-1"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[status] }}
                />
                {STATUS_LABELS[status] || status}: {count}
              </Badge>
            ))}
          </div>
        )}

        {/* Views */}
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-[400px] w-full" />
          </div>
        ) : (
          <>
            {effectiveViewMode === "day" && (
              <DayView
                currentDate={currentDate}
                appointments={appointments}
                onSelectAppointment={handleSelectAppointment}
                onNewAppointment={(d) => handleNewAppointment(d)}
              />
            )}
            {effectiveViewMode === "week" && (
              <WeekView
                currentDate={currentDate}
                appointments={appointments}
                onSelectAppointment={handleSelectAppointment}
              />
            )}
            {effectiveViewMode === "month" && (
              <MonthView
                currentDate={currentDate}
                appointments={appointments}
                onSelectAppointment={handleSelectAppointment}
                onNewAppointment={(d) => handleNewAppointment(d)}
              />
            )}
            {effectiveViewMode === "list" && (
              <AgendaListView
                appointments={appointments}
                isLoading={isLoading}
                onSelectAppointment={handleSelectAppointment}
                onExport={handleExportList}
              />
            )}

            {/* A visão Lista tem o próprio empty state (DataTable) */}
            {!isLoading && appointments.length === 0 && effectiveViewMode !== "list" && (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    Nenhum agendamento neste período
                  </p>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* FAB desktop com leque de ações rápidas (estilo Clínica Experts) */}
        <Fab
          actions={[
            { label: "Novo agendamento", icon: CalendarPlus, onClick: () => handleNewAppointment(undefined, "appointment") },
            { label: "Novo bloqueio", icon: Ban, onClick: () => handleNewAppointment(undefined, "block") },
            { label: "Novo lembrete", icon: Bell, onClick: () => handleNewAppointment(undefined, "reminder") },
            { label: "Novo evento", icon: CalendarRange, onClick: () => handleNewAppointment(undefined, "event") },
          ]}
        />

        {/* Dialogs */}
        <AppointmentFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          initialDate={formInitialDate}
          initialKind={formKind}
        />

        <AppointmentDetailsSheet
          appointment={selectedAppointment}
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
        />
      </div>
    </TooltipProvider>
  );
};

export default Agenda;
