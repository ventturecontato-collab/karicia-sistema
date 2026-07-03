import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Link2, XCircle, Lightbulb, Plus, CheckCircle2 } from "lucide-react";
import type { FinancialTransaction } from "@/types/clinic";
import type { BankTransaction } from "@/hooks/useBankReconciliation";
import type { MatchSuggestion } from "@/utils/reconciliationEngine";
import { findMatches } from "@/utils/reconciliationEngine";
import { toast } from "sonner";

interface ReconciliationInterfaceProps {
  bankTransactions: BankTransaction[];
  systemTransactions: FinancialTransaction[];
  onMatch: (bankTxId: string, systemTxId: string, confidence: number) => void;
  onIgnore: (bankTxId: string, reason: string) => void;
  onCreateFromBank: (bankTx: BankTransaction) => void;
  onAutoMatchAll: (matches: MatchSuggestion[]) => void;
}

const formatCurrency = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const formatDate = (d: string) => {
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
};

export default function ReconciliationInterface({
  bankTransactions,
  systemTransactions,
  onMatch,
  onIgnore,
  onCreateFromBank,
  onAutoMatchAll,
}: ReconciliationInterfaceProps) {
  const [systemSearch, setSystemSearch] = useState("");
  const [bankSearch, setBankSearch] = useState("");
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);
  const [selectedBank, setSelectedBank] = useState<string | null>(null);

  const pendingBank = useMemo(
    () => bankTransactions.filter((t) => t.status === "pending"),
    [bankTransactions]
  );

  const unmatchedSystem = useMemo(
    () => {
      const matchedIds = new Set(
        bankTransactions.filter((t) => t.matched_transaction_id).map((t) => t.matched_transaction_id)
      );
      return systemTransactions.filter((t) => !matchedIds.has(t.id));
    },
    [systemTransactions, bankTransactions]
  );

  const suggestions = useMemo(
    () =>
      findMatches(
        pendingBank.map((t) => ({
          id: t.id,
          date: t.date,
          description: t.description,
          amount: Number(t.amount),
          type: t.type as "credit" | "debit",
          status: t.status,
        })),
        unmatchedSystem
      ),
    [pendingBank, unmatchedSystem]
  );

  const getSuggestionsForBank = useCallback(
    (bankId: string) => suggestions.filter((s) => s.bankTxId === bankId),
    [suggestions]
  );

  const getSuggestionsForSystem = useCallback(
    (sysId: string) => suggestions.filter((s) => s.systemTxId === sysId),
    [suggestions]
  );

  const filteredSystem = useMemo(() => {
    if (!systemSearch) return unmatchedSystem;
    const q = systemSearch.toLowerCase();
    return unmatchedSystem.filter(
      (t) => t.description?.toLowerCase().includes(q) || String(t.amount).includes(q)
    );
  }, [unmatchedSystem, systemSearch]);

  const filteredBank = useMemo(() => {
    if (!bankSearch) return pendingBank;
    const q = bankSearch.toLowerCase();
    return pendingBank.filter(
      (t) => t.description.toLowerCase().includes(q) || String(t.amount).includes(q)
    );
  }, [pendingBank, bankSearch]);

  const handleManualMatch = () => {
    if (selectedSystem && selectedBank) {
      onMatch(selectedBank, selectedSystem, 100);
      setSelectedSystem(null);
      setSelectedBank(null);
      toast.success("Transações conciliadas!");
    }
  };

  const highConfidenceMatches = useMemo(
    () => suggestions.filter((s) => s.confidence >= 80),
    [suggestions]
  );

  return (
    <div className="space-y-4">
      {/* Action bar */}
      <div className="flex items-center gap-3 flex-wrap">
        {selectedSystem && selectedBank && (
          <Button onClick={handleManualMatch} className="gap-2">
            <Link2 className="h-4 w-4" /> Conciliar Selecionados
          </Button>
        )}
        {highConfidenceMatches.length > 0 && (
          <Button
            variant="outline"
            onClick={() => onAutoMatchAll(highConfidenceMatches)}
            className="gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            Conciliar Automáticos ({highConfidenceMatches.length})
          </Button>
        )}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* System transactions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Lançamentos do Sistema ({unmatchedSystem.length})
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={systemSearch}
                onChange={(e) => setSystemSearch(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[400px]">
              <div className="space-y-1 p-3">
                {filteredSystem.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhum lançamento pendente
                  </p>
                )}
                {filteredSystem.map((tx) => {
                  const sugs = getSuggestionsForSystem(tx.id);
                  return (
                    <div
                      key={tx.id}
                      className={`flex items-start gap-3 rounded-md border p-2.5 text-sm cursor-pointer transition-colors ${
                        selectedSystem === tx.id
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => setSelectedSystem(selectedSystem === tx.id ? null : tx.id)}
                    >
                      <Checkbox
                        checked={selectedSystem === tx.id}
                        onCheckedChange={() => setSelectedSystem(selectedSystem === tx.id ? null : tx.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">
                            {formatDate(tx.date)} - {tx.description}
                          </span>
                          <span className={`font-bold whitespace-nowrap ${tx.type === "receita" ? "text-green-600" : "text-red-500"}`}>
                            {formatCurrency(Number(tx.amount))}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {tx.type === "receita" ? "Entrada" : "Saída"}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">{tx.status}</Badge>
                          {sugs.length > 0 && (
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-5 px-1.5 text-xs gap-1">
                                  <Lightbulb className="h-3 w-3" /> Sugestões: {sugs.length}
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-72 p-3">
                                <p className="font-medium text-sm mb-2">Possíveis Matches:</p>
                                {sugs.map((s) => {
                                  const bankTx = pendingBank.find((b) => b.id === s.bankTxId);
                                  if (!bankTx) return null;
                                  return (
                                    <div key={s.bankTxId} className="flex items-center justify-between py-1.5 border-b last:border-0">
                                      <div className="text-xs">
                                        <p className="font-medium">{s.confidence}% - {formatDate(bankTx.date)}</p>
                                        <p className="text-muted-foreground truncate max-w-[160px]">{bankTx.description}</p>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-6 text-xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onMatch(s.bankTxId, s.systemTxId, s.confidence);
                                        }}
                                      >
                                        Conciliar
                                      </Button>
                                    </div>
                                  );
                                })}
                              </PopoverContent>
                            </Popover>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Bank transactions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Transações Bancárias ({pendingBank.length})
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[400px]">
              <div className="space-y-1 p-3">
                {filteredBank.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhuma transação pendente
                  </p>
                )}
                {filteredBank.map((tx) => {
                  const sugs = getSuggestionsForBank(tx.id);
                  const bestConfidence = sugs.length > 0 ? Math.max(...sugs.map((s) => s.confidence)) : 0;
                  return (
                    <div
                      key={tx.id}
                      className={`flex items-start gap-3 rounded-md border p-2.5 text-sm cursor-pointer transition-colors ${
                        selectedBank === tx.id
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      }`}
                      onClick={() => setSelectedBank(selectedBank === tx.id ? null : tx.id)}
                    >
                      <Checkbox
                        checked={selectedBank === tx.id}
                        onCheckedChange={() => setSelectedBank(selectedBank === tx.id ? null : tx.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">
                            {formatDate(tx.date)} - {tx.description}
                          </span>
                          <span className={`font-bold whitespace-nowrap ${tx.type === "credit" ? "text-green-600" : "text-red-500"}`}>
                            {formatCurrency(Number(tx.amount))}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {tx.type === "credit" ? "Crédito" : "Débito"}
                          </Badge>
                          {bestConfidence > 0 && (
                            <Badge variant={bestConfidence >= 80 ? "default" : "secondary"} className="text-xs">
                              {bestConfidence}% ✓
                            </Badge>
                          )}
                          <div className="ml-auto flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 px-1.5 text-xs gap-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCreateFromBank(tx);
                              }}
                            >
                              <Plus className="h-3 w-3" /> Criar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 px-1.5 text-xs gap-1 text-muted-foreground"
                              onClick={(e) => {
                                e.stopPropagation();
                                onIgnore(tx.id, "Manual");
                              }}
                            >
                              <XCircle className="h-3 w-3" /> Ignorar
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
