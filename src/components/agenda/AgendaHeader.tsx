import { Calendar, CalendarRange, CalendarDays, List, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgendaDateNavigator } from "./AgendaDateNavigator";
import { AgendaProfessionalFilter } from "./AgendaProfessionalFilter";
import { AgendaAdvancedFilters, type AdvancedFilters } from "./AgendaAdvancedFilters";
import { StatusLegend } from "./StatusLegend";
import { GoogleCalendarButton } from "./GoogleCalendarButton";
import type { Professional } from "@/hooks/useAppointments";

type ViewMode = "day" | "week" | "month" | "list";

interface Props {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  currentDate: Date;
  onDateChange: (date: Date) => void;
  professionals: Professional[];
  selectedProfessionals: string[];
  onProfessionalFilterChange: (ids: string[]) => void;
  onNewAppointment: () => void;
  advancedFilters: AdvancedFilters;
  onAdvancedFiltersChange: (filters: AdvancedFilters) => void;
  isMobile?: boolean;
}

export function AgendaHeader({
  viewMode,
  onViewModeChange,
  currentDate,
  onDateChange,
  professionals,
  selectedProfessionals,
  onProfessionalFilterChange,
  onNewAppointment,
  advancedFilters,
  onAdvancedFiltersChange,
  isMobile,
}: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Agenda</h1>
          <p className="text-sm text-muted-foreground hidden sm:block">Gerenciamento de consultas e agendamentos</p>
        </div>
        <div className="flex items-center gap-2">
          <GoogleCalendarButton />
          <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={onNewAppointment}>
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Novo Agendamento</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Hide view mode tabs on mobile — forced to DayView */}
        {!isMobile && (
          <Tabs value={viewMode} onValueChange={(v) => onViewModeChange(v as ViewMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="day" className="h-7 text-xs gap-1 px-2.5">
                <Calendar className="h-3.5 w-3.5" /> Dia
              </TabsTrigger>
              <TabsTrigger value="week" className="h-7 text-xs gap-1 px-2.5">
                <CalendarRange className="h-3.5 w-3.5" /> Semana
              </TabsTrigger>
              <TabsTrigger value="month" className="h-7 text-xs gap-1 px-2.5">
                <CalendarDays className="h-3.5 w-3.5" /> Mês
              </TabsTrigger>
              <TabsTrigger value="list" className="h-7 text-xs gap-1 px-2.5">
                <List className="h-3.5 w-3.5" /> Lista
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        <AgendaDateNavigator currentDate={currentDate} viewMode={viewMode} onDateChange={onDateChange} />

        <div className="ml-auto flex items-center gap-1">
          <AgendaAdvancedFilters filters={advancedFilters} onChange={onAdvancedFiltersChange} />
          <AgendaProfessionalFilter
            professionals={professionals}
            selected={selectedProfessionals}
            onChange={onProfessionalFilterChange}
          />
          <StatusLegend />
        </div>
      </div>
    </div>
  );
}
