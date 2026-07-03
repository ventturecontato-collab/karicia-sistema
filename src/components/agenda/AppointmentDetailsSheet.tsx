import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  CalendarDays,
  Clock,
  User,
  Stethoscope,
  Phone,
  FileText,
  CheckCircle,
  XCircle,
  Play,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  STATUS_COLORS,
  STATUS_LABELS,
  useUpdateAppointmentStatus,
  useStatusHistory,
  type AppointmentWithDetails,
} from "@/hooks/useAppointments";
import {
  useAppointmentNotifications,
  NOTIFICATION_TYPE_LABELS,
} from "@/hooks/useNotifications";
import { useState } from "react";
import { CancelAppointmentDialog } from "./CancelAppointmentDialog";

interface Props {
  appointment: AppointmentWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AppointmentDetailsSheet({ appointment, open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const updateStatus = useUpdateAppointmentStatus();
  const { data: history = [] } = useStatusHistory(appointment?.id);
  const { data: notifications = [] } = useAppointmentNotifications(appointment?.id);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (!appointment) return null;

  const apptDate = new Date(appointment.date);
  const statusColor = STATUS_COLORS[appointment.status] || "#6B7280";
  const duration = appointment.duration_minutes || 30;
  const endMs = apptDate.getTime() + duration * 60000;
  const endTime = format(new Date(endMs), "HH:mm");

  const changeStatus = (toStatus: string) => {
    updateStatus.mutate({
      id: appointment.id,
      fromStatus: appointment.status,
      toStatus,
    });
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-base truncate">
                  {appointment.title || appointment.patient?.full_name || appointment.reason || appointment.appointment_type || "Compromisso"}
                </SheetTitle>
                <Badge
                  className="mt-0.5 text-[10px]"
                  style={{ backgroundColor: statusColor, color: "#fff" }}
                >
                  {STATUS_LABELS[appointment.status]}
                </Badge>
              </div>
            </div>
          </SheetHeader>

          {/* Quick actions */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {appointment.status === "agendada" && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => changeStatus("confirmada")}
              >
                <CheckCircle className="h-3 w-3 text-green-500" /> Confirmar
              </Button>
            )}
            {(appointment.status === "agendada" || appointment.status === "confirmada") && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => changeStatus("em_atendimento")}
              >
                <Play className="h-3 w-3 text-amber-500" /> Iniciar
              </Button>
            )}
            {appointment.status === "em_atendimento" && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1"
                onClick={() => changeStatus("realizada")}
              >
                <CheckCircle className="h-3 w-3" /> Realizada
              </Button>
            )}
            {appointment.status !== "cancelada" && appointment.status !== "realizada" && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1 text-destructive"
                onClick={() => setCancelOpen(true)}
              >
                <XCircle className="h-3 w-3" /> Cancelar
              </Button>
            )}
          </div>

          <Separator className="mb-4" />

          {/* Info */}
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="capitalize">
                {format(apptDate, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>
                {format(apptDate, "HH:mm")} — {endTime} ({duration}min)
              </span>
            </div>
            {appointment.professional && (
              <div className="flex min-w-0 items-center gap-2">
                <Stethoscope className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="truncate">{appointment.professional.name}</span>
                {appointment.professional.specialty && (
                  <span className="truncate text-muted-foreground">· {appointment.professional.specialty}</span>
                )}
              </div>
            )}
            {appointment.appointment_type && (
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="truncate">{appointment.appointment_type}</span>
              </div>
            )}
            {appointment.patient?.phone && (
              <div className="flex min-w-0 items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                <a
                  href={`https://wa.me/55${appointment.patient.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-primary hover:underline"
                >
                  {appointment.patient.phone}
                </a>
              </div>
            )}
          </div>

          {/* Reason & notes */}
          {(appointment.reason || appointment.internal_notes) && (
            <>
              <Separator className="my-4" />
              {appointment.reason && (
                <div className="mb-3">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Motivo</p>
                  <p className="text-sm line-clamp-4 break-words">{appointment.reason}</p>
                </div>
              )}
              {appointment.internal_notes && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Observações internas</p>
                  <p className="text-sm line-clamp-4 break-words">{appointment.internal_notes}</p>
                </div>
              )}
            </>
          )}

          {/* Status timeline */}
          {history.length > 0 && (
            <>
              <Separator className="my-4" />
              <p className="text-xs font-semibold text-muted-foreground mb-2">Histórico</p>
              <div className="space-y-2">
                {history.map((h) => (
                  <div key={h.id} className="flex items-start gap-2 text-xs">
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[h.to_status] || "#6B7280" }}
                    />
                    <div className="min-w-0">
                      <span className="font-medium">{STATUS_LABELS[h.to_status] || h.to_status}</span>
                      <span className="text-muted-foreground ml-1">
                        {format(new Date(h.changed_at), "dd/MM/yy HH:mm")}
                      </span>
                      {h.notes && <p className="text-muted-foreground line-clamp-2 break-words">{h.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Notifications */}
          {notifications.length > 0 && (
            <>
              <Separator className="my-4" />
              <p className="text-xs font-semibold text-muted-foreground mb-2">Notificações</p>
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div key={n.id} className="flex items-start gap-2 text-xs">
                    {n.status === "sent" && (
                      <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0 mt-0.5" />
                    )}
                    {n.status === "scheduled" && (
                      <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    {n.status === "failed" && (
                      <XCircle className="h-3.5 w-3.5 text-destructive shrink-0 mt-0.5" />
                    )}
                    {n.status === "cancelled" && (
                      <XCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span className="font-medium">
                        {NOTIFICATION_TYPE_LABELS[n.type] || n.type}
                      </span>
                      <span className="text-muted-foreground ml-1">
                        {n.sent_at
                          ? format(new Date(n.sent_at), "dd/MM/yy HH:mm")
                          : format(new Date(n.scheduled_for), "dd/MM/yy HH:mm")}
                      </span>
                      {n.status === "failed" && n.error_message && (
                        <p className="text-destructive">{n.error_message}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <Separator className="my-4" />
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-1.5 text-xs"
            onClick={() => {
              onOpenChange(false);
              navigate(`/pacientes/${appointment.patient_id}`);
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir Prontuário do Paciente
          </Button>
        </SheetContent>
      </Sheet>

      <CancelAppointmentDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        appointmentId={appointment.id}
        currentStatus={appointment.status}
      />
    </>
  );
}
