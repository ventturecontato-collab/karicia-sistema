import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Target } from "lucide-react";
import { formatCurrency } from "@/utils/formatters";

interface Props {
  goal: { target: number; current: number; progress: number } | null;
}

export default function GoalProgressCard({ goal }: Props) {
  if (!goal) return null;

  const { target, current, progress } = goal;
  const color =
    progress >= 100 ? "text-emerald-500" :
    progress >= 80 ? "text-yellow-500" :
    progress >= 50 ? "text-primary" :
    "text-destructive";

  return (
    <Card className="border-primary/20">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-sm">Meta do Período</h3>
            {progress >= 100 && <span className="text-base">🏆</span>}
          </div>
          <span className={`text-2xl font-bold ${color}`}>{progress.toFixed(0)}%</span>
        </div>
        <Progress value={Math.min(progress, 100)} className="mt-4 h-3" />
        <div className="mt-3 flex justify-between text-sm">
          <span className="font-medium">{formatCurrency(current)}</span>
          <span className="text-muted-foreground">/ {formatCurrency(target)}</span>
        </div>
        {progress < 100 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Faltam {formatCurrency(target - current)} para atingir a meta
          </p>
        )}
      </CardContent>
    </Card>
  );
}
