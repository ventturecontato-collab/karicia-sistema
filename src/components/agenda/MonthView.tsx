import { useMemo, useState, useRef, useCallback } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isToday,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus } from "lucide-react";
import { STATUS_COLORS, STATUS_LABELS, type AppointmentWithDetails } from "@/hooks/useAppointments";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";

// Canônico iniciando no domingo; rotacionado conforme o 1º dia da semana.
const WEEKDAYS_SUN = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface Props {
  currentDate: Date;
  appointments: AppointmentWithDetails[];
  onSelectAppointment: (appt: AppointmentWithDetails) => void;
  onNewAppointment: (date: Date) => void;
}

export function MonthView({ currentDate, appointments, onSelectAppointment, onNewAppointment }: Props) {
  const [openDay, setOpenDay] = useState<string | null>(null);
  const dblClickRef = useRef(false);
  const { data: agendaSettings } = useAgendaSettings();
  const weekStartsOn = agendaSettings?.weekStartsOn ?? 1;
  const weekdays =
    weekStartsOn === 1 ? [...WEEKDAYS_SUN.slice(1), WEEKDAYS_SUN[0]] : WEEKDAYS_SUN;

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn });
    const result: Date[][] = [];
    let week: Date[] = [];
    let day = start;
    while (day <= end) {
      week.push(day);
      if (week.length === 7) {
        result.push(week);
        week = [];
      }
      day = addDays(day, 1);
    }
    return result;
  }, [currentDate, weekStartsOn]);

  const byDay = useMemo(() => {
    const map: Record<string, AppointmentWithDetails[]> = {};
    appointments.forEach((a) => {
      const key = format(new Date(a.date), "yyyy-MM-dd");
      if (!map[key]) map[key] = [];
      map[key].push(a);
    });
    return map;
  }, [appointments]);

  const handleDoubleClick = useCallback((day: Date) => {
    dblClickRef.current = true;
    setOpenDay(null);
    onNewAppointment(day);
    setTimeout(() => { dblClickRef.current = false; }, 300);
  }, [onNewAppointment]);

  const handleClick = useCallback((key: string) => {
    setTimeout(() => {
      if (!dblClickRef.current) {
        setOpenDay((prev) => (prev === key ? null : key));
      }
    }, 200);
  }, []);

  return (
    <div className="border rounded-lg bg-card overflow-hidden">
      <div className="grid grid-cols-7">
        {weekdays.map((wd) => (
          <div key={wd} className="text-center py-2 text-xs font-medium text-muted-foreground border-b">
            {wd}
          </div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} className="grid grid-cols-7">
          {week.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const dayAppts = byDay[key] || [];
            const inMonth = isSameMonth(day, currentDate);
            const today = isToday(day);
            const maxDots = 3;
            const count = dayAppts.length;

            return (
              <Popover
                key={key}
                open={openDay === key}
                onOpenChange={(open) => {
                  if (!dblClickRef.current) setOpenDay(open ? key : null);
                }}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <PopoverTrigger asChild>
                      <button
                        className={cn(
                          "min-h-[80px] p-1.5 border-t border-r text-left relative transition-colors hover:bg-muted/30",
                          !inMonth && "opacity-40",
                          today && "ring-1 ring-inset ring-primary"
                        )}
                        onClick={() => handleClick(key)}
                        onDoubleClick={() => handleDoubleClick(day)}
                      >
                        <span
                          className={cn(
                            "text-xs font-medium",
                            today && "bg-primary text-primary-foreground rounded-full w-5 h-5 inline-flex items-center justify-center"
                          )}
                        >
                          {format(day, "d")}
                        </span>
                        {count > 0 && (
                          <div className="flex items-center gap-0.5 mt-1 flex-wrap">
                            {dayAppts.slice(0, maxDots).map((a) => (
                              <span
                                key={a.id}
                                className="w-2 h-2 rounded-full"
                                style={{
                                  backgroundColor: STATUS_COLORS[a.status] || "#6B7280",
                                  boxShadow: a.professional?.color_hex
                                    ? `0 0 0 1px ${a.professional.color_hex}`
                                    : undefined,
                                }}
                              />
                            ))}
                            {count > maxDots && (
                              <span className="text-[9px] text-muted-foreground">
                                +{count - maxDots}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    </PopoverTrigger>
                  </TooltipTrigger>
                  {count > 0 && (
                    <TooltipContent side="top" className="text-xs">
                      {count} consulta{count !== 1 ? "s" : ""}
                    </TooltipContent>
                  )}
                </Tooltip>

                <PopoverContent className="w-[calc(100vw-3rem)] sm:w-80 p-3" align="start">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold capitalize">
                      {format(day, "EEEE, d 'de' MMMM", { locale: ptBR })}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 gap-1 px-2 text-[10px]"
                      onClick={() => {
                        setOpenDay(null);
                        onNewAppointment(day);
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      Novo
                    </Button>
                  </div>
                  {count === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">
                      Nenhum agendamento
                    </p>
                  ) : (
                    <ScrollArea className="max-h-56">
                      <div className="space-y-0.5">
                        <div className="grid grid-cols-[50px_1fr_auto] gap-1 text-[10px] font-medium text-muted-foreground pb-1 border-b mb-1">
                          <span>Horário</span>
                          <span>Paciente / Profissional</span>
                          <span>Status</span>
                        </div>
                        {dayAppts.map((a) => {
                          const time = format(new Date(a.date), "HH:mm");
                          return (
                            <button
                              key={a.id}
                              className="w-full grid grid-cols-[50px_1fr_auto] gap-1 items-center text-left py-1 px-0.5 rounded hover:bg-muted/50 transition-colors"
                              onClick={() => {
                                setOpenDay(null);
                                onSelectAppointment(a);
                              }}
                            >
                              <span className="text-[11px] font-mono font-medium">{time}</span>
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium truncate">{a.title || a.patient?.full_name || a.reason || a.appointment_type || "—"}</p>
                                {a.professional && (
                                  <p className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full shrink-0"
                                      style={{ backgroundColor: a.professional.color_hex || "#6B7280" }}
                                    />
                                    {a.professional.name}
                                  </p>
                                )}
                              </div>
                              <Badge
                                variant="outline"
                                className="text-[9px] h-4 px-1 shrink-0"
                                style={{
                                  borderColor: STATUS_COLORS[a.status] || "#6B7280",
                                  color: STATUS_COLORS[a.status] || "#6B7280",
                                }}
                              >
                                {STATUS_LABELS[a.status] || a.status}
                              </Badge>
                            </button>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  )}
                </PopoverContent>
              </Popover>
            );
          })}
        </div>
      ))}
    </div>
  );
}
