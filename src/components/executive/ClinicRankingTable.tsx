import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, TrendingUp, Users, CalendarDays, ArrowDownCircle } from "lucide-react";
import { formatCurrency } from "@/utils/formatters";

interface ClinicBreakdown {
  clinicId: string;
  clinicName: string;
  revenue: number;
  expenses: number;
  patients: number;
  appointments: number;
}

interface Props {
  clinics: ClinicBreakdown[];
  isLoading: boolean;
}

const getMedalColor = (pos: number): string => {
  switch (pos) {
    case 1: return "text-yellow-500";
    case 2: return "text-gray-400";
    case 3: return "text-amber-700";
    default: return "text-muted-foreground";
  }
};

export default function ClinicRankingTable({ clinics, isLoading }: Props) {
  if (clinics.length <= 1) return null;

  const sorted = [...clinics].sort((a, b) => b.revenue - a.revenue);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Building2 className="h-4 w-4 text-primary" />
          Ranking de Unidades
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Header */}
            <div className="hidden sm:grid grid-cols-[2.5rem_1fr_6rem_6rem_4rem_4rem] gap-2 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
              <span>#</span>
              <span>Unidade</span>
              <span className="text-right">Receita</span>
              <span className="text-right">Despesa</span>
              <span className="text-right">Pac.</span>
              <span className="text-right">Cons.</span>
            </div>
            {sorted.map((clinic, index) => {
              const pos = index + 1;
              const profit = clinic.revenue - clinic.expenses;
              return (
                <div
                  key={clinic.clinicId}
                  className="grid grid-cols-[2.5rem_1fr] sm:grid-cols-[2.5rem_1fr_6rem_6rem_4rem_4rem] gap-2 items-center rounded-lg border p-3 transition-colors hover:bg-accent/30"
                >
                  <span className={`font-display text-lg font-bold text-center ${getMedalColor(pos)}`}>
                    {pos}º
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{clinic.clinicName}</p>
                    <div className="sm:hidden flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                      <span>{formatCurrency(clinic.revenue)}</span>
                      <span className="flex items-center gap-0.5"><Users className="h-3 w-3" /> {clinic.patients}</span>
                      <span className="flex items-center gap-0.5"><CalendarDays className="h-3 w-3" /> {clinic.appointments}</span>
                    </div>
                  </div>
                  <span className="hidden sm:block text-sm font-semibold text-right text-emerald-600">{formatCurrency(clinic.revenue)}</span>
                  <span className="hidden sm:block text-sm text-right text-destructive">{formatCurrency(clinic.expenses)}</span>
                  <span className="hidden sm:block text-sm text-right text-muted-foreground">{clinic.patients}</span>
                  <span className="hidden sm:block text-sm text-right text-muted-foreground">{clinic.appointments}</span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
