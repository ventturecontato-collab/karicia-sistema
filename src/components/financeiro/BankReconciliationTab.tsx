import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, History, ShieldAlert } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBankReconciliation, type BankTransaction } from "@/hooks/useBankReconciliation";
import { useFinancial } from "@/hooks/useFinancial";
import ReconciliationSummary from "./ReconciliationSummary";
import ReconciliationInterface from "./ReconciliationInterface";
import ImportStatementDialog from "./ImportStatementDialog";
import TransactionFormDialog from "./TransactionFormDialog";
import DuplicateDetectionPanel from "./DuplicateDetectionPanel";
import type { MatchSuggestion } from "@/utils/reconciliationEngine";
import { detectSpecialTransaction } from "@/utils/reconciliationEngine";
import { toast } from "sonner";
import type { FinancialTransaction } from "@/types/clinic";
import { format, startOfYear, endOfYear } from "date-fns";

export default function BankReconciliationTab() {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id || "";
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [createTxFromBank, setCreateTxFromBank] = useState<BankTransaction | null>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);

  const now = new Date();
  const yearFilters = {
    dateFrom: format(startOfYear(now), "yyyy-MM-dd"),
    dateTo: format(endOfYear(now), "yyyy-MM-dd"),
  };

  const bank = useBankReconciliation(selectedAccountId || undefined);
  const financial = useFinancial(yearFilters);

  // Auto-select first account
  if (bank.accounts.length > 0 && !selectedAccountId) {
    setSelectedAccountId(bank.accounts[0].id);
  }

  const handleImport = useCallback(
    async (data: {
      accountId: string;
      periodStart: string;
      periodEnd: string;
      transactions: any[];
      fileName: string;
      fileType: string;
      columnMapping?: any;
      autoReconcile: boolean;
    }) => {
      // Create import record
      const importRecord = await bank.createImport.mutateAsync({
        clinic_id: clinicId,
        bank_account_id: data.accountId,
        file_name: data.fileName,
        file_type: data.fileType,
        period_start: data.periodStart,
        period_end: data.periodEnd,
        total_transactions: data.transactions.length,
        auto_matched: 0,
        pending_match: data.transactions.length,
        status: "completed",
        column_mapping: data.columnMapping || null,
      });

      // Insert bank transactions
      const bankTxs = data.transactions.map((tx) => {
        const special = detectSpecialTransaction(tx.description);
        return {
          clinic_id: clinicId,
          import_id: importRecord.id,
          bank_account_id: data.accountId,
          date: tx.date,
          description: tx.description,
          amount: tx.amount,
          type: tx.type,
          balance: tx.balance || null,
          raw_data: tx.raw || null,
          status: special.shouldIgnore ? "ignored" : "pending",
          match_confidence: null,
          matched_transaction_id: null,
          ignore_reason: special.shouldIgnore ? special.ignoreReason || null : null,
        };
      });

      await bank.insertBankTransactions.mutateAsync(bankTxs);
    },
    [clinicId, bank]
  );

  const handleMatch = useCallback(
    async (bankTxId: string, systemTxId: string, confidence: number) => {
      try {
        await bank.matchTransaction.mutateAsync({ bankTxId, systemTxId, confidence });
        toast.success("Transação conciliada!");
      } catch {
        toast.error("Erro ao conciliar");
      }
    },
    [bank]
  );

  const handleIgnore = useCallback(
    async (bankTxId: string, reason: string) => {
      try {
        await bank.ignoreTransaction.mutateAsync({ id: bankTxId, reason });
        toast.success("Transação ignorada");
      } catch {
        toast.error("Erro ao ignorar");
      }
    },
    [bank]
  );

  const handleAutoMatchAll = useCallback(
    async (matches: MatchSuggestion[]) => {
      let count = 0;
      const seen = new Set<string>();
      for (const m of matches) {
        if (seen.has(m.bankTxId) || seen.has(m.systemTxId)) continue;
        try {
          await bank.matchTransaction.mutateAsync({
            bankTxId: m.bankTxId,
            systemTxId: m.systemTxId,
            confidence: m.confidence,
          });
          seen.add(m.bankTxId);
          seen.add(m.systemTxId);
          count++;
        } catch { /* skip */ }
      }
      toast.success(`${count} transações conciliadas automaticamente!`);
    },
    [bank]
  );

  const handleCreateFromBank = useCallback((bankTx: BankTransaction) => {
    setCreateTxFromBank(bankTx);
  }, []);

  const handleSaveCreatedTx = useCallback(
    async (tx: Omit<FinancialTransaction, "id" | "created_at">) => {
      try {
        const created = await financial.createTransaction.mutateAsync(tx);
        if (createTxFromBank) {
          await bank.matchTransaction.mutateAsync({
            bankTxId: createTxFromBank.id,
            systemTxId: created.id,
            confidence: 100,
          });
        }
        toast.success("Lançamento criado e conciliado!");
        setCreateTxFromBank(null);
      } catch {
        toast.error("Erro ao criar lançamento");
      }
    },
    [createTxFromBank, bank, financial]
  );

  const lastImport = bank.imports.length > 0 ? bank.imports[0] : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Conciliação Bancária</h2>
          {lastImport && (
            <p className="text-xs text-muted-foreground">
              Última importação: {new Date(lastImport.created_at).toLocaleDateString("pt-BR")} - {lastImport.file_name}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {bank.accounts.length > 1 && (
            <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Conta" />
              </SelectTrigger>
              <SelectContent>
                {bank.accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="sm" className="gap-1">
            <History className="h-4 w-4" /> Histórico
            {bank.imports.length > 0 && (
              <Badge variant="secondary" className="ml-1">{bank.imports.length}</Badge>
            )}
          </Button>
          {selectedAccountId && bank.transactions.length > 0 && (
            <Button
              variant={showDuplicates ? "default" : "outline"}
              size="sm"
              className="gap-1"
              onClick={() => setShowDuplicates(!showDuplicates)}
            >
              <ShieldAlert className="h-4 w-4" /> Duplicatas
            </Button>
          )}
          <Button onClick={() => setImportDialogOpen(true)} className="gap-1">
            <Upload className="h-4 w-4" /> Importar Extrato
          </Button>
        </div>
      </div>

      {/* Summary */}
      {bank.summary ? (
        <ReconciliationSummary {...bank.summary} />
      ) : selectedAccountId ? (
        <Skeleton className="h-[100px] w-full" />
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Upload className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="font-medium">Nenhuma conta bancária cadastrada</p>
          <p className="text-sm">Clique em "Importar Extrato" para começar</p>
        </div>
      )}

      {/* Duplicate detection panel */}
      {showDuplicates && selectedAccountId && bank.transactions.length > 0 && (
        <DuplicateDetectionPanel
          bankTransactions={bank.transactions}
          systemTransactions={financial.transactions}
          onDeleteBankTx={(id) => bank.ignoreTransaction.mutate({ id, reason: "Duplicata removida" })}
          onDeleteSystemTx={(id) => financial.deleteTransaction.mutate(id)}
          onIgnoreBankTx={(id, reason) => bank.ignoreTransaction.mutate({ id, reason })}
          onMatchAndKeep={(bankTxId, systemTxId) => handleMatch(bankTxId, systemTxId, 100)}
        />
      )}

      {/* Reconciliation interface */}
      {selectedAccountId && bank.transactions.length > 0 && !showDuplicates && (
        <ReconciliationInterface
          bankTransactions={bank.transactions}
          systemTransactions={financial.transactions}
          onMatch={handleMatch}
          onIgnore={handleIgnore}
          onCreateFromBank={handleCreateFromBank}
          onAutoMatchAll={handleAutoMatchAll}
        />
      )}

      {/* Import dialog */}
      <ImportStatementDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        accounts={bank.accounts}
        clinicId={clinicId}
        onCreateAccount={(a) => bank.createAccount.mutateAsync(a)}
        onImport={handleImport}
        existingBankTxs={bank.transactions.map((t) => ({
          date: t.date,
          amount: Number(t.amount),
          description: t.description,
        }))}
      />

      {/* Create transaction from bank tx */}
      <TransactionFormDialog
        open={!!createTxFromBank}
        onOpenChange={(v) => { if (!v) setCreateTxFromBank(null); }}
        onSubmit={handleSaveCreatedTx}
        loading={financial.createTransaction.isPending}
        editData={
          createTxFromBank
            ? ({
                description: createTxFromBank.description,
                amount: createTxFromBank.amount,
                type: createTxFromBank.type === "credit" ? "receita" : "despesa",
                date: createTxFromBank.date,
                status: "pago",
                clinic_id: clinicId,
              } as any)
            : null
        }
      />
    </div>
  );
}
