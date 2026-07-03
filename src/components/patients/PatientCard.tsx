import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { formatCPF, formatPhone, formatDate } from "@/utils/formatters";
import PatientAvatar from "@/components/patients/PatientAvatar";

interface PatientCardProps {
  patient: PatientRow;
}

const PatientCard = ({ patient }: PatientCardProps) => {
  const navigate = useNavigate();

  return (
    <div
      className="card-premium cursor-pointer p-4 hover:-translate-y-0.5"
      onClick={() => navigate(`/pacientes/${patient.id}`)}
    >
      <div className="flex items-start gap-3">
        <PatientAvatar patientId={patient.id} clinicId={patient.clinic_id} photoUrl={patient.photo_url ?? null} fullName={patient.full_name} size="sm" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="heading-card truncate">{patient.full_name}</p>
            <Badge variant={patient.status === "ativo" ? "default" : "secondary"} className="shrink-0 text-[10px] font-medium">
              {patient.status === "ativo" ? "Ativo" : "Inativo"}
            </Badge>
          </div>
          {patient.cpf && (
            <p className="text-xs font-mono tabular-nums text-muted-foreground">{formatCPF(patient.cpf)}</p>
          )}
          {patient.phone && (
            <p className="text-xs font-medium tabular-nums text-muted-foreground">{formatPhone(patient.phone)}</p>
          )}
          <div className="flex items-center gap-2 pt-1">
            <span className="truncate text-[11px] text-muted-foreground">Atualizado: {formatDate(patient.updated_at)}</span>
            {patient.insurance_name && (
              <Shield className="h-3.5 w-3.5 shrink-0 text-primary" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(PatientCard);
