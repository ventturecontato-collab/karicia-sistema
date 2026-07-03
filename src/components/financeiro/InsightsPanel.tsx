import { useState, useEffect } from "react";
import { Lightbulb, ChevronDown, ChevronUp, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import InsightCard from "./InsightCard";
import { useFinancialInsights } from "@/hooks/useFinancialInsights";
import type { FinancialMetrics } from "@/hooks/useFinancial";
import type { FinancialGoal } from "@/types/clinic";

interface Props {
  metrics?: FinancialMetrics;
  monthlyEvolution: { month: string; entradas: number; saidas: number; faturamento: number }[];
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
  currentGoal?: FinancialGoal;
  dateFrom: string;
  dateTo: string;
}

export default function InsightsPanel({ metrics, monthlyEvolution, categoryBreakdown, currentGoal, dateFrom, dateTo }: Props) {
  const { insights } = useFinancialInsights({ metrics, monthlyEvolution, categoryBreakdown, currentGoal, dateFrom, dateTo });
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);

  // Reset dismissed when data changes
  useEffect(() => {
    setDismissed(new Set());
  }, [dateFrom, dateTo]);

  const visible = insights.filter((i) => !dismissed.has(i.id));
  if (visible.length === 0) return null;

  const shown = expanded ? visible : visible.slice(0, 5);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Lightbulb className="h-4 w-4 text-yellow-500" />
            Insights e Projeções
            <Badge variant="secondary" className="text-xs">{visible.length}</Badge>
          </CardTitle>
          {visible.length > 1 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setDismissed(new Set(insights.map((i) => i.id)))}>
              <XCircle className="h-3 w-3" /> Dispensar todos
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {shown.map((insight) => (
          <InsightCard key={insight.id} insight={insight} onDismiss={(id) => setDismissed((prev) => new Set(prev).add(id))} />
        ))}
        {visible.length > 5 && (
          <Button variant="ghost" size="sm" className="w-full text-xs gap-1" onClick={() => setExpanded(!expanded)}>
            {expanded ? <><ChevronUp className="h-3 w-3" /> Mostrar menos</> : <><ChevronDown className="h-3 w-3" /> Ver mais ({visible.length - 5})</>}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
