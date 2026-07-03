import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, AlertTriangle } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/utils/formatters";
import { PLAN_TYPES } from "@/utils/validators";

const PlanoSaudeTab = ({ patient }: { patient: PatientRow }) => {
  const { data: insurance } = useQuery({
    queryKey: ["patient_insurance", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("patient_insurance").select("*").eq("patient_id", patient.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const isExpired = insurance?.expiry_date ? new Date(insurance.expiry_date) < new Date() : false;
  const planLabel = PLAN_TYPES.find((p) => p.value === insurance?.plan_type)?.label || insurance?.plan_type;

  if (!insurance && !patient.insurance_name) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center mt-4">
        <Shield className="mb-4 h-12 w-12 text-muted-foreground/50" />
        <h3 className="font-display text-lg font-semibold">Sem plano de saúde</h3>
        <p className="text-sm text-muted-foreground">Paciente não possui plano de saúde cadastrado.</p>
      </div>
    );
  }

  return (
    <div className="pt-4">
      <Card className="max-w-lg">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Shield className="h-4 w-4 text-primary" /> Plano de Saúde
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Operadora</span><span className="font-medium">{insurance?.provider || patient.insurance_name}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Carteirinha</span><span className="font-mono font-medium">{insurance?.card_number || patient.insurance_number || "—"}</span></div>
          {insurance?.expiry_date && (
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Validade</span>
              <span className="flex items-center gap-2">
                {formatDate(insurance.expiry_date)}
                {isExpired && <Badge variant="destructive" className="text-xs"><AlertTriangle className="h-3 w-3 mr-1" /> Vencido</Badge>}
              </span>
            </div>
          )}
          {planLabel && <div className="flex justify-between"><span className="text-muted-foreground">Tipo</span><Badge variant="secondary">{planLabel}</Badge></div>}
        </CardContent>
      </Card>
    </div>
  );
};

export default PlanoSaudeTab;
