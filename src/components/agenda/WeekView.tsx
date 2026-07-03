import { useMemo } from "react";
import { format, startOfWeek, addDays, isSameDay, isToday, getHours, getMinutes } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AppointmentCard } from "./AppointmentCard";
import { computeOverlapLayout } from "./overlapLayout";
import { Badge } from "@/components/ui/badge";
import { useAgendaSettings } from "@/hooks/useAgendaSettings";
import type { AppointmentWithDetails } from "@/hooks/useAppointments";

const START_HOUR = 7;
const END_HOUR = 20;
const SLOT_HEIGHT = 40;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

interface Props {
  currentDate: Date;
  appointments: AppointmentWithDetails[];
  onSelectAppointment: (appt: AppointmentWithDetails) => void;
}

export function WeekView({ currentDate, appointments, onSelectAppointment }: Props) {
  const { data: agendaSettings } = useAgendaSettings();
  const weekStart = startOfWeek(currentDate, { weekStartsOn: agendaSettings?.weekStartsOn ?? 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const byDay = useMemo(() => {
    const map: Record<string, AppointmentWithDetails[]> = {};
    days.forEach((d) => {
      const key = format(d, "yyyy-MM-dd");
      map[key] = appointments.filter((a) => isSameDay(new Date(a.date), d));
    });
    return map;
  }, [appointments, days]);

  const totalHeight = (END_HOUR - START_HOUR + 1) * SLOT_HEIGHT;

  return (
    <div className="border rounded-lg bg-card overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b">
        <div className="p-1" />
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const count = byDay[key]?.length || 0;
          return (
            <div
              key={key}
              className={cn(
                "text-center py-2 border-l text-xs",
                isToday(d) && "bg-primary/10"
              )}
            >
              <div className="text-muted-foreground capitalize">
                {format(d, "EEE", { locale: ptBR })}
              </div>
              <div className={cn("font-bold text-sm", isToday(d) && "text-primary")}>
                {format(d, "d")}
              </div>
              {count > 0 && (
                <Badge variant="secondary" className="text-[9px] h-4 px-1 mt-0.5">
                  {count}
                </Badge>
              )}
            </div>
          );
        })}
      </div>

      {/* Grid */}
      <div className="overflow-y-auto" style={{ maxHeight: "calc(100dvh - 260px)" }}>
        <div className="grid grid-cols-[56px_repeat(7,1fr)]" style={{ height: totalHeight }}>
          {/* Time column */}
          <div className="relative">
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="absolute left-0 right-0 text-[10px] text-muted-foreground text-right pr-2 -mt-2 select-none"
                style={{ top: (hour - START_HOUR) * SLOT_HEIGHT }}
              >
                {String(hour).padStart(2, "0")}:00
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((d) => {
            const key = format(d, "yyyy-MM-dd");
            const dayAppts = byDay[key] || [];
            return (
              <div key={key} className="relative border-l">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="absolute left-0 right-0 border-t border-border/30"
                    style={{ top: (hour - START_HOUR) * SLOT_HEIGHT, height: SLOT_HEIGHT }}
                  />
                ))}
                {(() => {
                  const layout = computeOverlapLayout(dayAppts);
                  return dayAppts.map((appt) => {
                    const apptDate = new Date(appt.date);
                    const h = getHours(apptDate);
                    const m = getMinutes(apptDate);
                    const top = (h - START_HOUR) * SLOT_HEIGHT + (m / 60) * SLOT_HEIGHT;
                    const info = layout.get(appt.id);
                    const colIndex = info?.columnIndex ?? 0;
                    const totalCols = info?.totalColumns ?? 1;
                    const leftPct = (colIndex / totalCols) * 100;
                    const widthPct = (1 / totalCols) * 100;
                    return (
                      <div
                        key={appt.id}
                        className="absolute z-10"
                        style={{
                          top,
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          paddingLeft: 2,
                          paddingRight: 2,
                        }}
                      >
                        <AppointmentCard
                          appointment={appt}
                          variant="compact"
                          onClick={() => onSelectAppointment(appt)}
                        />
                      </div>
                    );
                  });
                })()}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
