import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { User, Stethoscope, DollarSign, MoreHorizontal, Play, Eye, Phone } from "lucide-react";
import { format, differenceInYears, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { CONSULTATION_STATUS_CONFIG, type ConsultationWithDetails } from "@/hooks/useConsultations";

interface ConsultaCardProps {
  consultation: ConsultationWithDetails;
  onStartAttendance?: (id: string) => void;
}

const ConsultaCard = ({ consultation, onStartAttendance }: ConsultaCardProps) => {
  const navigate = useNavigate();
  const statusConfig = CONSULTATION_STATUS_CONFIG[consultation.status] || CONSULTATION_STATUS_CONFIG.pendente;

  const apptDate = consultation.appointment?.date ? parseISO(consultation.appointment.date) : null;
  const endDate = apptDate && consultation.appointment?.duration_minutes
    ? new Date(apptDate.getTime() + consultation.appointment.duration_minutes * 60000)
    : null;

  const patientAge = consultation.patient?.date_of_birth
    ? differenceInYears(new Date(), parseISO(consultation.patient.date_of_birth))
    : null;

  const paymentLabel =
    consultation.payment_status === "pago" ? "Pago" :
    consultation.payment_status === "plano_saude" ? "Plano de Saúde" : "Não pago";

  const paymentClass =
    consultation.payment_status === "pago" ? "text-success" :
    consultation.payment_status === "plano_saude" ? "text-primary" : "text-destructive";

  return (
    <div className="card-premium p-4">
      {/* Status badge + menu */}
      <div className="mb-3 flex items-center justify-between">
        <Badge className={`${statusConfig.bgClass} border-0 text-[10px] font-semibold uppercase tracking-wide`}>
          {consultation.status === "em_atendimento" && <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-success" />}
          {statusConfig.label}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigate(`/consultas/${consultation.id}`)}>
              Ver Detalhes
            </DropdownMenuItem>
            <DropdownMenuItem>Editar Consulta</DropdownMenuItem>
            <DropdownMenuItem>Confirmar Presença</DropdownMenuItem>
            <DropdownMenuItem>Remarcar</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Cancelar</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Time (hierarquia primaria) */}
      {apptDate && (
        <div className="mb-3 flex items-baseline gap-2">
          <span className="stat-value-lg">{format(apptDate, "HH:mm")}</span>
          {endDate && (
            <span className="text-sm tabular-nums text-muted-foreground">
              — {format(endDate, "HH:mm")}
            </span>
          )}
          {consultation.appointment?.duration_minutes && (
            <span className="text-xs text-muted-foreground">
              ({consultation.appointment.duration_minutes}min)
            </span>
          )}
        </div>
      )}

      {/* Patient (hierarquia secundaria) */}
      {consultation.patient && (
        <div className="mb-2 flex items-start gap-2">
          <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="heading-card truncate">
              {consultation.patient.full_name}
              {patientAge !== null && (
                <span className="ml-1.5 whitespace-nowrap text-sm font-normal text-muted-foreground">
                  · {patientAge} anos
                </span>
              )}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {consultation.patient.cpf && (
                <button
                  className="text-xs font-mono tabular-nums text-primary hover:underline"
                  onClick={() => navigate(`/pacientes/${consultation.patient?.id}`)}
                >
                  CPF: {consultation.patient.cpf}
                </button>
              )}
              {consultation.patient.insurance_name && (
                <Badge variant="outline" className="text-[10px] font-medium">
                  {consultation.patient.insurance_name}
                </Badge>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Professional */}
      {consultation.professional && (
        <div className="mb-2 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <Stethoscope className="h-4 w-4 shrink-0" />
          <span className="truncate">{consultation.professional.name}</span>
          {consultation.professional.specialty && (
            <span className="truncate text-xs">· {consultation.professional.specialty}</span>
          )}
        </div>
      )}

      {/* Reason */}
      {consultation.chief_complaint && (
        <p className="mb-2 line-clamp-2 text-sm text-muted-foreground">{consultation.chief_complaint}</p>
      )}

      {/* Value & payment */}
      {consultation.value != null && consultation.value > 0 && (
        <div className="mb-3 flex items-center gap-2 text-sm">
          <DollarSign className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="font-semibold tabular-nums">
            R$ {consultation.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </span>
          <span className={`text-xs font-medium ${paymentClass}`}>· {paymentLabel}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2 border-t">
        {(consultation.status === "pendente" || consultation.status === "confirmada") && (
          <Button size="sm" className="gap-1.5" onClick={() => onStartAttendance?.(consultation.id)}>
            <Play className="h-3.5 w-3.5" />
            Iniciar Atendimento
          </Button>
        )}
        {consultation.status === "em_atendimento" && (
          <Button size="sm" className="gap-1.5" onClick={() => navigate(`/consultas/${consultation.id}/atender`)}>
            <Play className="h-3.5 w-3.5" />
            Continuar Atendimento
          </Button>
        )}
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/consultas/${consultation.id}`)}>
          <Eye className="h-3.5 w-3.5" />
          Ver Detalhes
        </Button>
        {consultation.patient?.phone && (
          <Button variant="ghost" size="icon" className="h-8 w-8 ml-auto" asChild>
            <a href={`https://wa.me/${consultation.patient.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener">
              <Phone className="h-4 w-4" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
};

export default memo(ConsultaCard);
