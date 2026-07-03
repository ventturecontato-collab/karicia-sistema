import { Card, CardContent } from "@/components/ui/card";
import { Stethoscope, DollarSign, Star, RefreshCw } from "lucide-react";

interface Props {
  stats: { consultations: number; revenue: number } | undefined;
}

const fmt = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const ProfessionalStatsCards = ({ stats }: Props) => {
  const cards = [
    { label: "Consultas", value: stats?.consultations ?? 0, icon: Stethoscope, color: "text-primary" },
    { label: "Receita", value: fmt(stats?.revenue ?? 0), icon: DollarSign, color: "text-emerald-500" },
    { label: "Avaliação", value: "—", icon: Star, color: "text-amber-500", sub: "Em breve" },
    { label: "Taxa Retorno", value: "—", icon: RefreshCw, color: "text-blue-500", sub: "Em breve" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {cards.map(c => (
        <Card key={c.label}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <c.icon className={`h-4 w-4 ${c.color}`} />
              {c.label}
            </div>
            <p className="text-2xl font-bold">{c.value}</p>
            {c.sub && <p className="text-xs text-muted-foreground">{c.sub}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default ProfessionalStatsCards;
