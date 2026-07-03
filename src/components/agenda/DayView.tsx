import { useEffect, useRef, useMemo } from "react";
import { isToday, getHours, getMinutes } from "date-fns";
import { AppointmentCard } from "./AppointmentCard";
import { computeOverlapLayout } from "./overlapLayout";
import type { AppointmentWithDetails } from "@/hooks/useAppointments";

const START_HOUR = 7;
const END_HOUR = 20;
const SLOT_HEIGHT = 48;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

interface Props {
  currentDate: Date;
  appointments: AppointmentWithDetails[];
  onSelectAppointment: (appt: AppointmentWithDetails) => void;
  onNewAppointment: (date: Date) => void;
}

function getTopPosition(date: Date): number {
  const h = getHours(date);
  const m = getMinutes(date);
  return (h - START_HOUR) * SLOT_HEIGHT + (m / 60) * SLOT_HEIGHT;
}

export function DayView({ currentDate, appointments, onSelectAppointment, onNewAppointment }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const today = isToday(currentDate);

  useEffect(() => {
    if (today && scrollRef.current) {
      const now = new Date();
      const top = getTopPosition(now) - 100;
      scrollRef.current.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [today]);

  const nowTop = useMemo(() => {
    if (!today) return null;
    return getTopPosition(new Date());
  }, [today]);

  const totalHeight = (END_HOUR - START_HOUR + 1) * SLOT_HEIGHT;

  return (
    <div ref={scrollRef} className="overflow-y-auto border rounded-lg bg-card" style={{ maxHeight: "calc(100dvh - 200px)" }}>
      <div className="relative" style={{ height: totalHeight }}>
        {/* Hour lines */}
        {HOURS.map((hour) => {
          const top = (hour - START_HOUR) * SLOT_HEIGHT;
          return (
            <div
              key={hour}
              className="absolute left-0 right-0 border-t border-border/50 flex"
              style={{ top }}
            >
              <span className="w-14 shrink-0 text-[10px] text-muted-foreground pr-2 text-right -mt-2 select-none">
                {String(hour).padStart(2, "0")}:00
              </span>
              <div
                className="flex-1 cursor-pointer hover:bg-muted/30 transition-colors"
                style={{ height: SLOT_HEIGHT }}
                onDoubleClick={() => {
                  const d = new Date(currentDate);
                  d.setHours(hour, 0, 0, 0);
                  onNewAppointment(d);
                }}
              />
            </div>
          );
        })}

        {/* Current time line */}
        {nowTop !== null && nowTop >= 0 && nowTop <= totalHeight && (
          <div className="absolute left-14 right-0 z-20 flex items-center" style={{ top: nowTop }}>
            <span className="w-2 h-2 rounded-full bg-destructive" />
            <div className="flex-1 h-px bg-destructive" />
          </div>
        )}

        {/* Appointments */}
        <div className="absolute left-14 right-0 top-0 bottom-0">
          {(() => {
            const layout = computeOverlapLayout(appointments);
            return appointments.map((appt) => {
              const apptDate = new Date(appt.date);
              const top = getTopPosition(apptDate);
              const info = layout.get(appt.id);
              const colIndex = info?.columnIndex ?? 0;
              const totalCols = info?.totalColumns ?? 1;
              const leftPct = (colIndex / totalCols) * 100;
              const widthPct = (1 / totalCols) * 100;
              return (
                <div
                  key={appt.id}
                  style={{
                    position: "absolute",
                    top,
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    paddingLeft: colIndex > 0 ? 2 : 0,
                    paddingRight: colIndex < totalCols - 1 ? 2 : 0,
                  }}
                >
                  <AppointmentCard
                    appointment={appt}
                    variant="full"
                    onClick={() => onSelectAppointment(appt)}
                  />
                </div>
              );
            });
          })()}
        </div>
      </div>
    </div>
  );
}
