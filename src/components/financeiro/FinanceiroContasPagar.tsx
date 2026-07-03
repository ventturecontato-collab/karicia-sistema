import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/utils/formatters";
import { AlertTriangle, Clock, Calendar, CheckCircle } from "lucide-react";
import { isBefore, isToday, addDays, isAfter, differenceInDays } from "date-fns";
import type { FinancialTransaction } from "@/types/clinic";

interface Props {
  transactions: FinancialTransaction[];
  onMarkPaid: (tx: FinancialTransaction) => void;
  onEdit: (tx: FinancialTransaction) => void;
  /** Tipo das contas exibidas: despesa = a pagar, receita = a receber. */
  tipo?: "receita" | "despesa";
}

type Group = { label: string; icon: React.ReactNode; items: FinancialTransaction[]; borderColor: string };

export default function FinanceiroContasPagar({ transactions, onMarkPaid, tipo = "despesa" }: Props) {
  const isReceber = tipo === "receita";
  const totalLabel = isReceber ? "Total a Receber" : "Total a Pagar";
  const actionLabel = isReceber ? "Receber" : "Pagar";
  const emptyLabel = isReceber ? "Nenhuma conta a receber 🎉" : "Nenhuma conta pendente 🎉";

  // Só as contas do tipo selecionado (pendingTransactions traz receita+despesa).
  const scoped = useMemo(() => transactions.filter((t) => t.type === tipo), [transactions, tipo]);

  const today = new Date();
  const overdue = scoped.filter((t) => t.due_date && isBefore(new Date(t.due_date), today) && !isToday(new Date(t.due_date)));
  const dueToday = scoped.filter((t) => t.due_date && isToday(new Date(t.due_date)));
  const thisWeek = scoped.filter((t) => t.due_date && isAfter(new Date(t.due_date), today) && isBefore(new Date(t.due_date), addDays(today, 7)));
  const later = scoped.filter((t) => t.due_date && isAfter(new Date(t.due_date), addDays(today, 6)));
  const noDueDate = scoped.filter((t) => !t.due_date);

  const totalPending = scoped.reduce((s, t) => s + Number(t.amount), 0);
  const overdueTotal = overdue.reduce((s, t) => s + Number(t.amount), 0);
  const todayTotal = dueToday.reduce((s, t) => s + Number(t.amount), 0);
  const weekTotal = thisWeek.reduce((s, t) => s + Number(t.amount), 0);

  const groups: Group[] = [
    { label: "Vencidas", icon: <AlertTriangle className="h-4 w-4 text-destructive" />, items: overdue, borderColor: "border-l-destructive" },
    { label: "Hoje", icon: <Clock className="h-4 w-4 text-yellow-500" />, items: dueToday, borderColor: "border-l-yellow-500" },
    { label: "Próximos 7 dias", icon: <Calendar className="h-4 w-4 text-primary" />, items: thisWeek, borderColor: "border-l-primary" },
    { label: "Posterior", icon: <Calendar className="h-4 w-4 text-muted-foreground" />, items: later, borderColor: "border-l-muted-foreground" },
  ];
  if (noDueDate.length > 0) groups.push({ label: "Sem vencimento", icon: <Calendar className="h-4 w-4 text-muted-foreground" />, items: noDueDate, borderColor: "border-l-muted" });

  return (
    <div className="space-y-6">
      {/* Summary */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">{totalLabel}</h3>
            <span className="text-2xl font-bold">{formatCurrency(totalPending)}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 text-sm">
            {overdueTotal > 0 && (
              <div className="flex items-center gap-2 text-destructive">
                <span className="h-2 w-2 rounded-full bg-destructive" />
                Vencidas: {formatCurrency(overdueTotal)} ({overdue.length})
              </div>
            )}
            {todayTotal > 0 && (
              <div className="flex items-center gap-2 text-yellow-600">
                <span className="h-2 w-2 rounded-full bg-yellow-500" />
                Hoje: {formatCurrency(todayTotal)} ({dueToday.length})
              </div>
            )}
            {weekTotal > 0 && (
              <div className="flex items-center gap-2 text-primary">
                <span className="h-2 w-2 rounded-full bg-primary" />
                7 dias: {formatCurrency(weekTotal)} ({thisWeek.length})
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {scoped.length === 0 && (
        <div className="text-center py-12">
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-500/50" />
          <p className="mt-4 text-sm font-medium text-muted-foreground">{emptyLabel}</p>
        </div>
      )}

      {/* Grouped lists */}
      {groups.filter((g) => g.items.length > 0).map((group) => (
        <div key={group.label}>
          <div className="flex items-center gap-2 mb-3">
            {group.icon}
            <h3 className="font-medium text-sm">{group.label} ({group.items.length})</h3>
          </div>
          <div className="space-y-2">
            {group.items.map((tx) => {
              const daysOverdue = tx.due_date ? differenceInDays(today, new Date(tx.due_date)) : 0;
              return (
                <Card key={tx.id} className={`border-l-4 ${group.borderColor}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{tx.description || "—"}</p>
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          {tx.due_date && <span>Venc.: {formatDate(tx.due_date)}</span>}
                          {tx.category && <Badge variant="outline" className="text-xs">{tx.category}</Badge>}
                          {daysOverdue > 0 && <span className="text-destructive font-medium">{daysOverdue} dia{daysOverdue > 1 ? "s" : ""} de atraso</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-sm">{formatCurrency(Number(tx.amount))}</span>
                        <Button size="sm" variant="outline" onClick={() => onMarkPaid(tx)}>
                          <CheckCircle className="h-4 w-4 mr-1" /> {actionLabel}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
