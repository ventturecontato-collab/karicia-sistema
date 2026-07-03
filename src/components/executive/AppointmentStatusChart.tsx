import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer as RC2 } from "recharts";
import { formatCurrency } from "@/utils/formatters";

interface Props {
  appointmentsByStatus: { name: string; value: number; color: string }[];
  leadsByStage: { stage: string; count: number }[];
  isLoading: boolean;
}

const STAGE_LABELS: Record<string, string> = {
  novo: "Novo",
  contato: "Contato",
  agendamento: "Agendamento",
  negociacao: "Negociação",
  convertido: "Convertido",
  perdido: "Perdido",
};

const STAGE_COLORS: Record<string, string> = {
  novo: "hsl(199, 89%, 48%)",
  contato: "hsl(262, 83%, 58%)",
  agendamento: "hsl(38, 92%, 50%)",
  negociacao: "hsl(152, 60%, 42%)",
  convertido: "hsl(152, 80%, 35%)",
  perdido: "hsl(0, 72%, 51%)",
};

export default function AppointmentStatusChart({ appointmentsByStatus, leadsByStage, isLoading }: Props) {
  const totalApts = appointmentsByStatus.reduce((s, d) => s + d.value, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Appointment Status */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Status das Consultas</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-[250px] w-full" />
          ) : totalApts === 0 ? (
            <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">Sem consultas</div>
          ) : (
            <>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={appointmentsByStatus}
                      cx="50%" cy="50%"
                      innerRadius={50} outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                      animationDuration={1000}
                    >
                      {appointmentsByStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => [value, ""]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "var(--radius)" }} />
                    <text x="50%" y="48%" textAnchor="middle" dominantBaseline="central" className="fill-foreground text-lg font-bold">
                      {totalApts}
                    </text>
                    <text x="50%" y="56%" textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground text-[10px]">
                      Total
                    </text>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 mt-2">
                {appointmentsByStatus.map((s) => (
                  <div key={s.name} className="flex items-center gap-1.5 text-xs">
                    <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="text-muted-foreground">{s.name} ({s.value})</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Leads by Stage */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Leads por Etapa</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-[250px] w-full" />
          ) : leadsByStage.length === 0 ? (
            <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">Sem leads</div>
          ) : (
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadsByStage.map((l) => ({ ...l, label: STAGE_LABELS[l.stage] || l.stage }))} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} horizontal={false} />
                  <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} width={90} />
                  <Tooltip formatter={(value: number) => [value, "Leads"]} contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "var(--radius)" }} />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} animationDuration={1200}>
                    {leadsByStage.map((entry) => (
                      <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] || "hsl(var(--primary))"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
