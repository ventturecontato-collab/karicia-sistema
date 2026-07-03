import { format, addDays, addWeeks, addMonths, subDays, subWeeks, subMonths, startOfWeek, endOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import { useState } from "react";

type ViewMode = "day" | "week" | "month" | "list";

interface Props {
  currentDate: Date;
  viewMode: ViewMode;
  onDateChange: (date: Date) => void;
}

export function AgendaDateNavigator({ currentDate, viewMode, onDateChange }: Props) {
  const [calOpen, setCalOpen] = useState(false);
  const { data: agendaSettings } = useAgendaSettings();
  const weekStartsOn = agendaSettings?.weekStartsOn ?? 1;

  const goBack = () => {
    if (viewMode === "day") onDateChange(subDays(currentDate, 1));
    else if (viewMode === "week" || viewMode === "list") onDateChange(subWeeks(currentDate, 1));
    else onDateChange(subMonths(currentDate, 1));
  };

  const goForward = () => {
    if (viewMode === "day") onDateChange(addDays(currentDate, 1));
    else if (viewMode === "week" || viewMode === "list") onDateChange(addWeeks(currentDate, 1));
    else onDateChange(addMonths(currentDate, 1));
  };

  const goToday = () => onDateChange(new Date());

  const getLabel = () => {
    if (viewMode === "day") return format(currentDate, "EEEE, d 'de' MMMM", { locale: ptBR });
    if (viewMode === "week" || viewMode === "list") {
      const start = startOfWeek(currentDate, { weekStartsOn });
      const end = endOfWeek(currentDate, { weekStartsOn });
      return `${format(start, "d MMM", { locale: ptBR })} — ${format(end, "d MMM yyyy", { locale: ptBR })}`;
    }
    return format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
  };

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="sm" onClick={goBack} className="h-8 w-8 p-0">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button variant="outline" size="sm" onClick={goToday} className="h-8 text-xs">
        Hoje
      </Button>
      <Popover open={calOpen} onOpenChange={setCalOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 text-xs font-medium capitalize min-w-[140px]">
            {getLabel()}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="center">
          <Calendar
            mode="single"
            selected={currentDate}
            onSelect={(d) => {
              if (d) { onDateChange(d); setCalOpen(false); }
            }}
            locale={ptBR}
          />
        </PopoverContent>
      </Popover>
      <Button variant="outline" size="sm" onClick={goForward} className="h-8 w-8 p-0">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
