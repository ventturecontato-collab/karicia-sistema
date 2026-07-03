import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProfessionalRow } from "@/hooks/useProfessionals";

const EMPLOYMENT_LABELS: Record<string, string> = {
  employee: "Funcionário (CLT)",
  autonomous: "Autônomo (RPA)",
  legal_entity: "Pessoa Jurídica (PJ)",
  partner: "Sócio",
};

const MODEL_LABELS: Record<string, string> = {
  percentage: "Percentual",
  fixed_per_appointment: "Valor Fixo por Consulta",
  monthly_salary: "Salário Fixo Mensal",
  room_rental: "Aluguel de Sala",
};

const fmt = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const RepasseCard = ({ professional }: { professional: ProfessionalRow }) => {
  const price = Number(professional.default_price) || 0;
  let profReceives = 0;
  let clinicReceives = 0;
  let description = "";

  if (professional.payment_model === "percentage" && professional.payment_percentage) {
    const pct = Number(professional.payment_percentage);
    profReceives = price * pct / 100;
    clinicReceives = price - profReceives;
    description = `${pct}% do valor da consulta`;
  } else if (professional.payment_model === "fixed_per_appointment" && professional.payment_fixed_amount) {
    profReceives = Number(professional.payment_fixed_amount);
    clinicReceives = price - profReceives;
    description = `${fmt(profReceives)} por consulta`;
  } else if (professional.payment_model === "monthly_salary" && professional.payment_monthly_salary) {
    description = `${fmt(Number(professional.payment_monthly_salary))} / mês`;
  } else if (professional.payment_model === "room_rental" && professional.payment_room_rental) {
    description = `Aluguel: ${fmt(Number(professional.payment_room_rental))} / mês`;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Modelo de Repasse</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Vínculo</span>
          <span className="font-medium">{EMPLOYMENT_LABELS[professional.employment_type || ""] || "Não definido"}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Modelo</span>
          <span className="font-medium">{MODEL_LABELS[professional.payment_model || ""] || "Não definido"}</span>
        </div>
        {description && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Repasse</span>
            <span className="font-medium">{description}</span>
          </div>
        )}
        {(professional.payment_model === "percentage" || professional.payment_model === "fixed_per_appointment") && price > 0 && (
          <div className="rounded-lg bg-muted/50 p-3 space-y-1 text-sm">
            <p className="text-muted-foreground">Exemplo (Consulta {fmt(price)}):</p>
            <p>→ Profissional recebe: <span className="font-semibold text-emerald-600">{fmt(profReceives)}</span></p>
            <p>→ Clínica fica: <span className="font-semibold text-primary">{fmt(clinicReceives)}</span></p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default RepasseCard;
