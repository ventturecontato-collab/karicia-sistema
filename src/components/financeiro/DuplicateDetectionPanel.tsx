import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, CheckCircle2, Copy, Trash2, Merge, ArrowRight, ShieldAlert, Undo2 } from "lucide-react";
import { detectAllDuplicates, type DuplicatePair } from "@/utils/reconciliationEngine";
import type { FinancialTransaction } from "@/types/clinic";
import type { BankTransaction } from "@/hooks/useBankReconciliation";
import { toast } from "sonner";

interface DuplicateDetectionPanelProps {
  bankTransactions: BankTransaction[];
  systemTransactions: FinancialTransaction[];
  onDeleteBankTx: (id: string) => void;
  onDeleteSystemTx: (id: string) => void;
  onIgnoreBankTx: (id: string, reason: string) => void;
  onMatchAndKeep: (bankTxId: string, systemTxId: string) => void;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const formatDate = (d: string) =>
  new Date(d + "T00:00:00").toLocaleDateString("pt-BR");

export default function DuplicateDetectionPanel({
  bankTransactions,
  systemTransactions,
  onDeleteBankTx,
  onDeleteSystemTx,
  onIgnoreBankTx,
  onMatchAndKeep,
}: DuplicateDetectionPanelProps) {
  const [confirmAction, setConfirmAction] = useState<{
    type: "delete_bank" | "delete_system" | "keep_both" | "merge";
    pair: DuplicatePair;
  } | null>(null);
  const [resolvedPairs, setResolvedPairs] = useState<Set<string>>(new Set());

  const duplicates = useMemo(() => {
    const bankForCheck = bankTransactions
      .filter((t) => t.status === "pending")
      .map((t) => ({
        id: t.id,
        date: t.date,
        amount: Number(t.amount),
        description: t.description,
        type: t.type,
      }));

    const sysForCheck = systemTransactions.map((t) => ({
      id: t.id,
      date: t.date,
      amount: Number(t.amount),
      description: t.description || "",
      type: t.type,
    }));

    return detectAllDuplicates(bankForCheck, sysForCheck);
  }, [bankTransactions, systemTransactions]);

  const pairKey = (p: DuplicatePair) => `${p.tx1Id}:${p.tx2Id}`;

  const activeDuplicates = duplicates.filter(
    (p) => !p.isReversal && !resolvedPairs.has(pairKey(p))
  );
  const reversals = duplicates.filter((p) => p.isReversal);

  const getTx1 = (pair: DuplicatePair) => {
    if (pair.tx1Source === "bank") return bankTransactions.find((t) => t.id === pair.tx1Id);
    return systemTransactions.find((t) => t.id === pair.tx1Id);
  };

  const getTx2 = (pair: DuplicatePair) => {
    if (pair.tx2Source === "bank") return bankTransactions.find((t) => t.id === pair.tx2Id);
    return systemTransactions.find((t) => t.id === pair.tx2Id);
  };

  const handleAction = (type: typeof confirmAction extends null ? never : NonNullable<typeof confirmAction>["type"], pair: DuplicatePair) => {
    setConfirmAction({ type, pair });
  };

  const executeAction = () => {
    if (!confirmAction) return;
    const { type, pair } = confirmAction;
    const key = pairKey(pair);

    switch (type) {
      case "delete_bank":
        if (pair.tx1Source === "bank") {
          onIgnoreBankTx(pair.tx1Id, "Duplicata removida");
        } else {
          onIgnoreBankTx(pair.tx2Id, "Duplicata removida");
        }
        setResolvedPairs((prev) => new Set(prev).add(key));
        toast.success("Duplicata do banco ignorada");
        break;

      case "delete_system":
        if (pair.tx2Source === "system") {
          onDeleteSystemTx(pair.tx2Id);
        } else {
          onDeleteSystemTx(pair.tx1Id);
        }
        setResolvedPairs((prev) => new Set(prev).add(key));
        toast.success("Lançamento do sistema excluído");
        break;

      case "keep_both":
        setResolvedPairs((prev) => new Set(prev).add(key));
        toast.success("Ambas mantidas – marcadas como revisadas");
        break;

      case "merge":
        // Merge = keep system tx, mark bank tx as matched
        const bankId = pair.tx1Source === "bank" ? pair.tx1Id : pair.tx2Id;
        const sysId = pair.tx1Source === "system" ? pair.tx1Id : pair.tx2Id;
        onMatchAndKeep(bankId, sysId);
        setResolvedPairs((prev) => new Set(prev).add(key));
        toast.success("Transações mescladas (conciliadas)");
        break;
    }

    setConfirmAction(null);
  };

  const confidenceBadge = (confidence: number) => {
    if (confidence >= 90) return <Badge className="bg-red-500 text-white text-xs">Alta {confidence}%</Badge>;
    if (confidence >= 75) return <Badge className="bg-amber-500 text-white text-xs">Média {confidence}%</Badge>;
    return <Badge variant="secondary" className="text-xs">Baixa {confidence}%</Badge>;
  };

  const sourceLabel = (source: "system" | "bank") =>
    source === "system" ? (
      <Badge variant="outline" className="text-xs">📋 Sistema</Badge>
    ) : (
      <Badge variant="outline" className="text-xs">🏦 Banco</Badge>
    );

  if (activeDuplicates.length === 0 && reversals.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-500" />
          <p className="font-medium">Nenhuma duplicata detectada</p>
          <p className="text-sm">Todas as transações são únicas</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            Detecção de Duplicatas
            {activeDuplicates.length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {activeDuplicates.length} encontrada(s)
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-3">
              {activeDuplicates.map((pair) => {
                const tx1 = getTx1(pair);
                const tx2 = getTx2(pair);
                if (!tx1 || !tx2) return null;

                const tx1Data = {
                  date: "date" in tx1 ? tx1.date : "",
                  description: "description" in tx1 ? (tx1.description || "") : "",
                  amount: Number("amount" in tx1 ? tx1.amount : 0),
                };
                const tx2Data = {
                  date: "date" in tx2 ? tx2.date : "",
                  description: "description" in tx2 ? (tx2.description || "") : "",
                  amount: Number("amount" in tx2 ? tx2.amount : 0),
                };

                return (
                  <div key={pairKey(pair)} className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-3">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        <span className="text-sm font-medium">Possível Duplicata</span>
                        {confidenceBadge(pair.confidence)}
                      </div>
                      <p className="text-xs text-muted-foreground">{pair.reason}</p>
                    </div>

                    {/* Side by side */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* TX 1 */}
                      <div className="rounded-md border bg-background p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          {sourceLabel(pair.tx1Source)}
                          <span className="text-xs text-muted-foreground">{formatDate(tx1Data.date)}</span>
                        </div>
                        <p className="text-sm font-medium truncate">{tx1Data.description}</p>
                        <p className="text-lg font-bold">{formatCurrency(tx1Data.amount)}</p>
                      </div>

                      {/* TX 2 */}
                      <div className="rounded-md border bg-background p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          {sourceLabel(pair.tx2Source)}
                          <span className="text-xs text-muted-foreground">{formatDate(tx2Data.date)}</span>
                        </div>
                        <p className="text-sm font-medium truncate">{tx2Data.description}</p>
                        <p className="text-lg font-bold">{formatCurrency(tx2Data.amount)}</p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 text-xs"
                        onClick={() => handleAction("keep_both", pair)}
                      >
                        <Copy className="h-3 w-3" /> Manter Ambas
                      </Button>

                      {pair.tx1Source === "bank" && pair.tx2Source === "system" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-xs text-destructive hover:text-destructive"
                            onClick={() => handleAction("delete_bank", pair)}
                          >
                            <Trash2 className="h-3 w-3" /> Remover do Banco
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-xs text-destructive hover:text-destructive"
                            onClick={() => handleAction("delete_system", pair)}
                          >
                            <Trash2 className="h-3 w-3" /> Remover do Sistema
                          </Button>
                          <Button
                            size="sm"
                            className="gap-1 text-xs"
                            onClick={() => handleAction("merge", pair)}
                          >
                            <Merge className="h-3 w-3" /> Mesclar (Conciliar)
                          </Button>
                        </>
                      )}

                      {pair.tx1Source === "bank" && pair.tx2Source === "bank" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleAction("delete_bank", pair)}
                        >
                          <Trash2 className="h-3 w-3" /> Remover Duplicata
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Reversals section */}
              {reversals.length > 0 && (
                <>
                  <Separator className="my-4" />
                  <div className="flex items-center gap-2 mb-2">
                    <Undo2 className="h-4 w-4 text-blue-500" />
                    <span className="text-sm font-medium">Estornos Detectados ({reversals.length})</span>
                  </div>
                  {reversals.map((pair) => {
                    const tx1 = getTx1(pair);
                    const tx2 = getTx2(pair);
                    if (!tx1 || !tx2) return null;

                    const tx1Data = {
                      date: "date" in tx1 ? tx1.date : "",
                      description: "description" in tx1 ? (tx1.description || "") : "",
                      amount: Number("amount" in tx1 ? tx1.amount : 0),
                    };
                    const tx2Data = {
                      date: "date" in tx2 ? tx2.date : "",
                      description: "description" in tx2 ? (tx2.description || "") : "",
                      amount: Number("amount" in tx2 ? tx2.amount : 0),
                    };

                    return (
                      <div key={pairKey(pair)} className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-3">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-xs text-blue-600">Estorno</Badge>
                          <span className="text-xs text-muted-foreground">{pair.reason}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <p className="font-medium truncate">{tx1Data.description}</p>
                            <p className="text-muted-foreground">{formatDate(tx1Data.date)} • {formatCurrency(tx1Data.amount)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <p className="font-medium truncate">{tx2Data.description}</p>
                              <p className="text-muted-foreground">{formatDate(tx2Data.date)} • {formatCurrency(tx2Data.amount)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Confirmation dialog */}
      <AlertDialog open={!!confirmAction} onOpenChange={(v) => { if (!v) setConfirmAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "keep_both" && "Manter Ambas Transações"}
              {confirmAction?.type === "delete_bank" && "Remover Transação do Banco"}
              {confirmAction?.type === "delete_system" && "Excluir Lançamento do Sistema"}
              {confirmAction?.type === "merge" && "Mesclar Transações"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "keep_both" &&
                "As duas transações serão mantidas e marcadas como revisadas. Não aparecerão mais como duplicatas."}
              {confirmAction?.type === "delete_bank" &&
                "A transação importada do banco será marcada como ignorada (duplicata). O lançamento do sistema será mantido."}
              {confirmAction?.type === "delete_system" &&
                "O lançamento do sistema será excluído permanentemente. A transação bancária será mantida. Esta ação não pode ser desfeita."}
              {confirmAction?.type === "merge" &&
                "A transação bancária será vinculada ao lançamento do sistema (conciliação). Ambas serão mantidas como um registro unificado."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeAction}
              className={confirmAction?.type === "delete_system" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
