import { memo } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, Ban, Bell, CalendarRange } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_COLORS, STATUS_LABELS, type AppointmentWithDetails, type AppointmentKind } from "@/hooks/useAppointments";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface AppointmentCardProps {
  appointment: AppointmentWithDetails;
  variant?: "full" | "compact" | "dot";
  onClick?: () => void;
}

/** Ícone por tipo (bloqueio/lembrete/evento). Agendamento = sem ícone. */
const KIND_ICON: Partial<Record<AppointmentKind, typeof Ban>> = {
  block: Ban,
  reminder: Bell,
  event: CalendarRange,
};

export const AppointmentCard = memo(function AppointmentCard({ appointment, variant = "full", onClick }: AppointmentCardProps) {
  const statusColor = STATUS_COLORS[appointment.status] || "#6B7280";
  const profColor = appointment.professional?.color_hex || statusColor;
  const time = format(new Date(appointment.date), "HH:mm", { locale: ptBR });
  const patientName = appointment.title
    || appointment.patient?.full_name
    || appointment.reason
    || appointment.appointment_type
    || "Compromisso";
  const duration = appointment.duration_minutes || 30;
  const KindIcon = appointment.kind ? KIND_ICON[appointment.kind] : undefined;

  if (variant === "dot") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onClick}
            className="w-2.5 h-2.5 rounded-full shrink-0 hover:scale-125 transition-transform"
            style={{ backgroundColor: statusColor }}
          />
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          <p className="font-medium">{time} - {patientName}</p>
          <p className="text-muted-foreground">{STATUS_LABELS[appointment.status]}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  if (variant === "compact") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onClick}
            className={cn(
              "w-full text-left rounded-md px-1.5 py-0.5 text-[11px] leading-tight truncate",
              "hover:shadow-md transition-shadow cursor-pointer border-l-2"
            )}
            style={{
              borderLeftColor: statusColor,
              backgroundColor: `${statusColor}15`,
            }}
          >
            {KindIcon ? <KindIcon className="inline-block h-2.5 w-2.5 mr-0.5 -mt-0.5 opacity-70" /> : null}
            <span className="font-medium">{time}</span>{" "}
            <span className="text-muted-foreground">{patientName.split(" ")[0]}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" className="text-xs max-w-[200px]">
          <p className="font-medium">{patientName}</p>
          <p>{time} · {duration}min</p>
          {appointment.professional && <p>{appointment.professional.name}</p>}
          <p className="text-muted-foreground">{STATUS_LABELS[appointment.status]}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  // Full variant — DayView grid: SLOT_HEIGHT = 48px per hour
  const heightPx = Math.max((duration / 60) * 48, 24);

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full rounded-md px-2 py-1 text-xs text-left overflow-hidden",
        "hover:shadow-lg transition-shadow cursor-pointer border-l-3",
        "flex flex-col gap-0.5"
      )}
      style={{
        borderLeftColor: profColor,
        backgroundColor: `${statusColor}18`,
        height: `${heightPx - 4}px`,
      }}
    >
      <div className="flex items-center gap-1 font-semibold">
        {KindIcon ? <KindIcon className="h-3 w-3 shrink-0 opacity-70" /> : null}
        <span>{time}</span>
        <span className="flex items-center gap-0.5 text-muted-foreground font-normal ml-auto">
          <Clock className="w-3 h-3" />
          {duration}min
        </span>
      </div>
      <span className="truncate font-medium">{patientName}</span>
      {appointment.professional && (
        <span className="truncate text-muted-foreground text-[10px]">
          {appointment.professional.name}
        </span>
      )}
    </button>
  );
});
