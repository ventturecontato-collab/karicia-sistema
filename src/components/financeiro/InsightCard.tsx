import { Lightbulb, AlertTriangle, AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinancialInsight } from "@/utils/financialInsights";

const config = {
  positive: {
    icon: Lightbulb,
    border: "border-l-4 border-emerald-500",
    bg: "bg-emerald-50/50 dark:bg-emerald-950/30",
    iconColor: "text-emerald-500",
  },
  warning: {
    icon: AlertCircle,
    border: "border-l-4 border-yellow-500",
    bg: "bg-yellow-50/50 dark:bg-yellow-950/30",
    iconColor: "text-yellow-500",
  },
  alert: {
    icon: AlertTriangle,
    border: "border-l-4 border-red-500",
    bg: "bg-red-50/50 dark:bg-red-950/30",
    iconColor: "text-red-500",
  },
};

interface Props {
  insight: FinancialInsight;
  onDismiss: (id: string) => void;
}

export default function InsightCard({ insight, onDismiss }: Props) {
  const c = config[insight.type];
  const Icon = c.icon;

  return (
    <div className={`${c.border} ${c.bg} rounded-lg p-3 flex items-start gap-3 animate-in fade-in slide-in-from-left-2 duration-300`}>
      <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${c.iconColor}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-tight line-clamp-2">{insight.title}</p>
          {insight.metric && (
            <span className={`text-xs font-bold shrink-0 ${c.iconColor}`}>{insight.metric}</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-3">{insight.description}</p>
      </div>
      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => onDismiss(insight.id)}>
        <X className="h-3 w-3" />
      </Button>
    </div>
  );
}
