import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { User, MapPin, Phone, AlertTriangle } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { formatCPF, formatPhone, formatCEP, formatDate, calculateAge } from "@/utils/formatters";
import { GENDER_OPTIONS, MARITAL_STATUS_OPTIONS, RELATIONSHIP_OPTIONS } from "@/utils/validators";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const DadosCadastraisTab = ({ patient }: { patient: PatientRow }) => {
  const genderLabel = GENDER_OPTIONS.find((g) => g.value === patient.gender)?.label || "—";
  const maritalLabel = MARITAL_STATUS_OPTIONS.find((m) => m.value === patient.marital_status)?.label || "—";
  const age = calculateAge(patient.date_of_birth);

  const { data: emergency } = useQuery({
    queryKey: ["emergency_contact", patient.id],
    queryFn: async () => {
      const { data } = await supabase.from("emergency_contacts").select("*").eq("patient_id", patient.id).maybeSingle();
      return data;
    },
  });

  const relationshipLabel = emergency?.relationship
    ? RELATIONSHIP_OPTIONS.find((r) => r.value === emergency.relationship)?.label || emergency.relationship
    : "—";

  const InfoRow = ({ label, value }: { label: string; value: string | null | undefined }) => (
    <div className="flex justify-between py-1.5 text-sm border-b border-border/50 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value || "—"}</span>
    </div>
  );

  return (
    <div className="grid gap-4 pt-4 sm:grid-cols-2">
      <Card>
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm"><User className="h-4 w-4 text-primary" /> Informações Pessoais</CardTitle></CardHeader>
        <CardContent>
          <InfoRow label="Nome completo" value={patient.full_name} />
          <InfoRow label="CPF" value={patient.cpf ? formatCPF(patient.cpf) : null} />
          <InfoRow label="RG" value={patient.rg} />
          <InfoRow label="Data de nascimento" value={patient.date_of_birth ? `${formatDate(patient.date_of_birth)} (${age} anos)` : null} />
          <InfoRow label="Sexo" value={genderLabel} />
          <InfoRow label="Estado civil" value={maritalLabel} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-primary" /> Endereço</CardTitle></CardHeader>
        <CardContent>
          <InfoRow label="CEP" value={patient.cep ? formatCEP(patient.cep) : null} />
          <InfoRow label="Endereço" value={[patient.address, patient.address_number].filter(Boolean).join(", ") || null} />
          <InfoRow label="Complemento" value={patient.address_complement} />
          <InfoRow label="Bairro" value={patient.neighborhood} />
          <InfoRow label="Cidade/UF" value={[patient.city, patient.state].filter(Boolean).join(" - ") || null} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-primary" /> Contatos</CardTitle></CardHeader>
        <CardContent>
          <InfoRow label="Telefone principal" value={patient.phone ? formatPhone(patient.phone) : null} />
          <InfoRow label="Telefone secundário" value={patient.secondary_phone ? formatPhone(patient.secondary_phone) : null} />
          <InfoRow label="Email" value={patient.email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm"><AlertTriangle className="h-4 w-4 text-warning" /> Contato de Emergência</CardTitle></CardHeader>
        <CardContent>
          {emergency ? (
            <>
              <InfoRow label="Nome" value={emergency.name} />
              <InfoRow label="Parentesco" value={relationshipLabel} />
              <InfoRow label="Telefone" value={emergency.phone ? formatPhone(emergency.phone) : null} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground py-2">Nenhum contato de emergência cadastrado.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DadosCadastraisTab;
