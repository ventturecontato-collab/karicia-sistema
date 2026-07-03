import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, CheckCircle2, Clock, TrendingDown, TrendingUp } from "lucide-react";

interface ReconciliationSummaryProps {
  systemBalance: number;
  bankBalance: number;
  difference: number;
  pendingCount: number;
  matchedCount: number;
  unmatchedBankCount: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

export default function ReconciliationSummary({
  systemBalance,
  bankBalance,
  difference,
  pendingCount,
  matchedCount,
  unmatchedBankCount,
}: ReconciliationSummaryProps) {
  const hasDivergence = Math.abs(difference) > 0.01;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          📊 Status da Conciliação
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Saldo do Sistema</p>
            <p className="text-lg font-bold flex items-center gap-1">
              <TrendingUp className="h-4 w-4 text-primary" />
              {formatCurrency(systemBalance)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Saldo do Banco</p>
            <p className="text-lg font-bold flex items-center gap-1">
              <TrendingDown className="h-4 w-4 text-blue-500" />
              {formatCurrency(bankBalance)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Diferença</p>
            <p className={`text-lg font-bold flex items-center gap-1 ${hasDivergence ? "text-destructive" : "text-green-600"}`}>
              {hasDivergence ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              {formatCurrency(difference)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Não conciliados</p>
            <p className="text-lg font-bold flex items-center gap-1">
              <Clock className="h-4 w-4 text-amber-500" />
              {pendingCount}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Sem match (banco)</p>
            <p className="text-lg font-bold text-orange-500">{unmatchedBankCount}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Conciliados</p>
            <p className="text-lg font-bold text-green-600 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              {matchedCount}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
