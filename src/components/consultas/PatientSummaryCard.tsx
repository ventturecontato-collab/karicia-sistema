import { Button } from "@/components/ui/button";
import { User, Phone, Mail, FileText } from "lucide-react";
import { differenceInYears, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";

interface PatientSummaryCardProps {
  patient: {
    id: string;
    full_name: string;
    cpf: string | null;
    phone: string | null;
    email: string | null;
    date_of_birth: string | null;
    insurance_name: string | null;
  };
  reason?: string | null;
}

const PatientSummaryCard = ({ patient, reason }: PatientSummaryCardProps) => {
  const navigate = useNavigate();
  const age = patient.date_of_birth ? differenceInYears(new Date(), parseISO(patient.date_of_birth)) : null;

  return (
    <div className="space-y-4">
      {/* Avatar + Name */}
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <User className="h-6 w-6 text-primary" />
        </div>
        <div>
          <p className="font-semibold text-foreground">{patient.full_name}</p>
          {age !== null && <p className="text-sm text-muted-foreground">{age} anos</p>}
        </div>
      </div>

      {/* CPF */}
      {patient.cpf && (
        <p className="text-sm text-muted-foreground">CPF: {patient.cpf}</p>
      )}

      {/* Contact */}
      {patient.phone && (
        <div className="flex items-center gap-2 text-sm">
          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{patient.phone}</span>
        </div>
      )}
      {patient.email && (
        <div className="flex items-center gap-2 text-sm">
          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate">{patient.email}</span>
        </div>
      )}

      {/* Insurance */}
      {patient.insurance_name && (
        <p className="text-sm">🏥 {patient.insurance_name}</p>
      )}

      {/* Reason */}
      {reason && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase">Motivo</p>
          <p className="text-sm">{reason}</p>
        </div>
      )}

      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => navigate(`/pacientes/${patient.id}`)}>
        <FileText className="h-3.5 w-3.5" />
        Prontuário Completo
      </Button>
    </div>
  );
};

export default PatientSummaryCard;
