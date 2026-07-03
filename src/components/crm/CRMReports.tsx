import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Target, Clock, DollarSign, Timer, MessageSquareReply, TrendingUp } from "lucide-react";
import { useLeadMetrics, usePipelineStages, useReportData, useResponseTimeMetrics } from "@/hooks/useLeads";
import { useStageCounts } from "@/hooks/useStageLeads";
import { usePipelines, useDefaultPipeline } from "@/hooks/usePipelines";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid } from "recharts";
import { formatDuration } from "@/lib/formatDuration";
import StatCard from "@/components/shared/StatCard";
import SectionHeader from "@/components/shared/SectionHeader";

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

const CRMReports = () => {
  const { data: pipelines = [] } = usePipelines();
  const defaultPipeline = useDefaultPipeline();
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const selectedPipelineId = pipelineId ?? defaultPipeline?.id ?? null;

  const { data: metrics } = useLeadMetrics();
  const { data: timeMetrics } = useResponseTimeMetrics();
  const { data: pipelineStages = [] } = usePipelineStages(selectedPipelineId);
  const { data: stageCounts = {} } = useStageCounts(selectedPipelineId);
  const { data: reportData } = useReportData();

  // Funil acumulativo: cada stage mostra leads nela + nas stages posteriores
  const funnelData = useMemo(() => {
    const stages = pipelineStages
      .filter((s) => s.stage_type !== "lost")
      .sort((a, b) => a.position - b.position);

    // Calcular valor acumulado de trás para frente
    const stageValues = stages.map((s) => stageCounts[s.name] || 0);
    const accumulated: number[] = [];
    let sum = 0;
    for (let i = stageValues.length - 1; i >= 0; i--) {
      sum += stageValues[i];
      accumulated[i] = sum;
    }

    return stages.map((s, i) => ({
      name: s.name,
      value: accumulated[i] || 0,
    }));
  }, [pipelineStages, stageCounts]);

  const sourceData = reportData?.sources ?? [];
  const lossData = reportData?.loss_reasons ?? [];
  const monthlyData = reportData?.monthly ?? [];

  const metricCards = [
    { icon: Users, label: "Total Leads", value: metrics?.total || 0 },
    { icon: Target, label: "Taxa Conversão", value: `${metrics?.conversionRate || 0}%` },
    { icon: Clock, label: "Tempo Médio", value: `${metrics?.avgDays || 0} dias` },
    { icon: DollarSign, label: "Valor Gerado", value: `R$ ${(metrics?.potentialValue || 0).toLocaleString("pt-BR")}` },
  ];

  const timeCards = [
    {
      icon: Timer,
      label: "1ª resposta",
      value: formatDuration(timeMetrics?.avgFirstResponseSec),
      hint: "Média do tempo até o SDR responder a primeira mensagem do lead",
    },
    {
      icon: MessageSquareReply,
      label: "Resposta média",
      value: formatDuration(timeMetrics?.avgResponseSec),
      hint: "Média geral entre mensagem do lead e resposta do SDR",
    },
    {
      icon: TrendingUp,
      label: "Até converter",
      value: formatDuration(timeMetrics?.avgConversionSec),
      hint: "Média de tempo desde a criação do lead até a conversão em paciente",
    },
  ];

  return (
    <div className="space-y-6">
      {pipelines.length > 1 && (
        <div className="flex justify-end">
          <Select
            value={selectedPipelineId ?? undefined}
            onValueChange={(v) => setPipelineId(v)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Pipeline" />
            </SelectTrigger>
            <SelectContent>
              {pipelines.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {metricCards.map((m) => (
          <StatCard
            key={m.label}
            label={m.label}
            value={m.value}
            icon={<m.icon className="h-4 w-4" />}
            size="lg"
          />
        ))}
      </div>

      {/* Response time metrics */}
      <section className="space-y-3">
        <SectionHeader title="Tempos de atendimento" level={3} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {timeCards.map((m) => (
            <StatCard
              key={m.label}
              label={m.label}
              value={m.value}
              icon={<m.icon className="h-4 w-4" />}
              variant="glass"
              size="lg"
            />
          ))}
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Funnel */}
        <Card>
          <CardHeader><CardTitle className="text-base">Funil de Conversão</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={funnelData} layout="vertical">
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Source pie */}
        <Card>
          <CardHeader><CardTitle className="text-base">Leads por Origem</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={sourceData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {sourceData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Monthly evolution */}
        <Card>
          <CardHeader><CardTitle className="text-base">Evolução Mensal</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="novos" stroke="hsl(var(--primary))" strokeWidth={2} name="Novos" />
                <Line type="monotone" dataKey="convertidos" stroke="#22c55e" strokeWidth={2} name="Convertidos" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Loss reasons */}
        <Card>
          <CardHeader><CardTitle className="text-base">Motivos de Perda</CardTitle></CardHeader>
          <CardContent>
            {lossData.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Nenhum lead perdido</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={lossData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CRMReports;
