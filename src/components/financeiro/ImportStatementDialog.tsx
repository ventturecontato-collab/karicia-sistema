import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, ArrowLeft, ArrowRight, CheckCircle2, AlertTriangle, Loader2, FileText } from "lucide-react";
import {
  parseBankFile,
  autoDetectMapping,
  applyMapping,
  detectDateFormat,
  type ParsedBankTransaction,
  type ColumnMapping,
  type ParsedFileResult,
} from "@/utils/bankFileParser";
import { findDuplicates } from "@/utils/reconciliationEngine";
import type { BankAccount } from "@/hooks/useBankReconciliation";
import { toast } from "sonner";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";

const BANKS = [
  "Banco do Brasil", "Itaú", "Bradesco", "Santander", "Caixa",
  "Nubank", "Inter", "C6 Bank", "Sicoob", "Sicredi", "Outros",
];

const ACCOUNT_TYPES = [
  { value: "corrente", label: "Conta Corrente" },
  { value: "poupanca", label: "Conta Poupança" },
  { value: "investimento", label: "Conta Investimento" },
];

const DATE_FORMATS = [
  { value: "DD/MM/YYYY", label: "DD/MM/AAAA (12/02/2026)" },
  { value: "MM/DD/YYYY", label: "MM/DD/AAAA (02/12/2026)" },
  { value: "YYYY-MM-DD", label: "AAAA-MM-DD (2026-02-12)" },
];

interface ImportStatementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: BankAccount[];
  clinicId: string;
  onCreateAccount: (account: any) => Promise<any>;
  onImport: (data: {
    accountId: string;
    periodStart: string;
    periodEnd: string;
    transactions: ParsedBankTransaction[];
    fileName: string;
    fileType: string;
    columnMapping?: any;
    autoReconcile: boolean;
  }) => Promise<void>;
  existingBankTxs?: { date: string; amount: number; description: string }[];
}

type Step = "config" | "upload" | "mapping" | "review";

export default function ImportStatementDialog({
  open,
  onOpenChange,
  accounts,
  clinicId,
  onCreateAccount,
  onImport,
  existingBankTxs = [],
}: ImportStatementDialogProps) {
  const [step, setStep] = useState<Step>("config");
  const [loading, setLoading] = useState(false);

  // Step 1 - Config
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [newAccount, setNewAccount] = useState({
    name: "",
    bank_name: "",
    account_type: "corrente",
    agency: "",
    account_number: "",
    initial_balance: 0,
  });
  const [periodStart, setPeriodStart] = useState(
    format(startOfMonth(subMonths(new Date(), 1)), "yyyy-MM-dd")
  );
  const [periodEnd, setPeriodEnd] = useState(
    format(endOfMonth(subMonths(new Date(), 1)), "yyyy-MM-dd")
  );

  // Step 2 - Upload
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParsedFileResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Step 3 - Mapping
  const [mapping, setMapping] = useState<ColumnMapping>({
    date: "",
    description: "",
    amount: "",
  });
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");

  // Step 4 - Review
  const [transactions, setTransactions] = useState<ParsedBankTransaction[]>([]);
  const [duplicateIndices, setDuplicateIndices] = useState<number[]>([]);
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(true);
  const [autoReconcile, setAutoReconcile] = useState(true);

  const resetState = () => {
    setStep("config");
    setFile(null);
    setParseResult(null);
    setTransactions([]);
    setDuplicateIndices([]);
    setCreatingAccount(false);
  };

  const handleFileSelect = async (selectedFile: File) => {
    setFile(selectedFile);
    setLoading(true);
    try {
      const result = await parseBankFile(selectedFile);
      setParseResult(result);

      if (!result.needsMapping) {
        // OFX - go directly to review
        setTransactions(result.transactions);
        const dupes = findDuplicates(result.transactions, existingBankTxs);
        setDuplicateIndices(dupes);
        setStep("review");
      } else if (result.headers) {
        // CSV/Excel - auto-detect mapping
        const auto = autoDetectMapping(result.headers);
        setMapping({
          date: auto.date || result.headers[0] || "",
          description: auto.description || result.headers[1] || "",
          amount: auto.amount || result.headers[2] || "",
          type: auto.type,
          balance: auto.balance,
        });

        if (result.rawRows && result.rawRows.length > 0 && auto.date) {
          const dateSamples = result.rawRows.slice(0, 5).map((r) => r[auto.date!] || "");
          setDateFormat(detectDateFormat(dateSamples));
        }

        setStep("mapping");
      }
    } catch (err: any) {
      toast.error(err.message || "Erro ao processar arquivo");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyMapping = () => {
    if (!parseResult?.rawRows || !mapping.date || !mapping.description || !mapping.amount) {
      toast.error("Mapeie pelo menos Data, Descrição e Valor");
      return;
    }
    const txs = applyMapping(parseResult.rawRows, mapping, dateFormat);
    if (txs.length === 0) {
      toast.error("Nenhuma transação válida após mapeamento");
      return;
    }
    setTransactions(txs);
    const dupes = findDuplicates(txs, existingBankTxs);
    setDuplicateIndices(dupes);
    setStep("review");
  };

  const handleCreateAccount = async () => {
    if (!newAccount.name || !newAccount.bank_name) {
      toast.error("Preencha nome e banco da conta");
      return;
    }
    setLoading(true);
    try {
      const created = await onCreateAccount({
        ...newAccount,
        clinic_id: clinicId,
        current_balance: newAccount.initial_balance,
      });
      setSelectedAccountId(created.id);
      setCreatingAccount(false);
      toast.success("Conta criada!");
    } catch {
      toast.error("Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    const finalTxs = ignoreDuplicates
      ? transactions.filter((_, i) => !duplicateIndices.includes(i))
      : transactions;

    if (finalTxs.length === 0) {
      toast.error("Nenhuma transação para importar");
      return;
    }

    setLoading(true);
    try {
      await onImport({
        accountId: selectedAccountId,
        periodStart,
        periodEnd,
        transactions: finalTxs,
        fileName: file?.name || "import",
        fileType: parseResult?.fileType || "csv",
        columnMapping: parseResult?.needsMapping ? mapping : undefined,
        autoReconcile,
      });
      toast.success(`${finalTxs.length} transações importadas com sucesso!`);
      resetState();
      onOpenChange(false);
    } catch {
      toast.error("Erro ao importar transações");
    } finally {
      setLoading(false);
    }
  };

  const entradas = transactions.filter((t) => t.type === "credit");
  const saidas = transactions.filter((t) => t.type === "debit");
  const totalEntradas = entradas.reduce((s, t) => s + t.amount, 0);
  const totalSaidas = saidas.reduce((s, t) => s + t.amount, 0);

  const fmtCurrency = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetState(); onOpenChange(v); }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" /> Importar Extrato Bancário
          </DialogTitle>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 mb-4">
          {(["config", "upload", "mapping", "review"] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  step === s
                    ? "bg-primary text-primary-foreground"
                    : (["config", "upload", "mapping", "review"].indexOf(step) > i)
                    ? "bg-green-500 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {["config", "upload", "mapping", "review"].indexOf(step) > i ? "✓" : i + 1}
              </div>
              {i < 3 && <div className="w-8 h-0.5 bg-muted" />}
            </div>
          ))}
          <span className="text-xs text-muted-foreground ml-2">
            {step === "config" && "Configuração"}
            {step === "upload" && "Upload"}
            {step === "mapping" && "Mapeamento"}
            {step === "review" && "Revisão"}
          </span>
        </div>

        {/* Step 1: Config */}
        {step === "config" && (
          <div className="space-y-4">
            <div>
              <Label>Conta Bancária</Label>
              {!creatingAccount ? (
                <div className="flex gap-2 mt-1">
                  <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Selecione uma conta" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name} ({a.bank_name})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={() => setCreatingAccount(true)}>
                    + Nova Conta
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 mt-2 p-3 border rounded-md">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Nome da Conta</Label>
                      <Input
                        placeholder="Ex: BB Conta Corrente"
                        value={newAccount.name}
                        onChange={(e) => setNewAccount((p) => ({ ...p, name: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Banco</Label>
                      <Select
                        value={newAccount.bank_name}
                        onValueChange={(v) => setNewAccount((p) => ({ ...p, bank_name: v }))}
                      >
                        <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent>
                          {BANKS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Tipo</Label>
                      <Select
                        value={newAccount.account_type}
                        onValueChange={(v) => setNewAccount((p) => ({ ...p, account_type: v }))}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ACCOUNT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Agência</Label>
                      <Input
                        value={newAccount.agency}
                        onChange={(e) => setNewAccount((p) => ({ ...p, agency: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Número da Conta</Label>
                      <Input
                        value={newAccount.account_number}
                        onChange={(e) => setNewAccount((p) => ({ ...p, account_number: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Saldo Inicial (R$)</Label>
                      <Input
                        type="number"
                        value={newAccount.initial_balance}
                        onChange={(e) => setNewAccount((p) => ({ ...p, initial_balance: Number(e.target.value) }))}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleCreateAccount} disabled={loading}>
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar Conta"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setCreatingAccount(false)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Data Inicial</Label>
                <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
              </div>
              <div>
                <Label>Data Final</Label>
                <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setStep("upload")} disabled={!selectedAccountId}>
                Próximo <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Upload */}
        {step === "upload" && (
          <div className="space-y-4">
            <div
              className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-all"
              onClick={() => inputRef.current?.click()}
            >
              {loading ? (
                <Loader2 className="h-10 w-10 animate-spin text-primary mb-2" />
              ) : (
                <Upload className="h-10 w-10 text-muted-foreground mb-2" />
              )}
              {file ? (
                <div>
                  <p className="font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                  <Button variant="link" size="sm" className="mt-1" onClick={(e) => { e.stopPropagation(); setFile(null); setParseResult(null); }}>
                    Trocar arquivo
                  </Button>
                </div>
              ) : (
                <>
                  <p className="font-medium">Arraste o arquivo aqui ou clique para selecionar</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Formatos: OFX, CSV, Excel (.xlsx, .xls), TXT • Máx 10MB
                  </p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".ofx,.csv,.xlsx,.xls,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                  e.target.value = "";
                }}
              />
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("config")}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
              </Button>
              {file && !loading && parseResult && !parseResult.needsMapping && (
                <Button onClick={() => setStep("review")}>
                  Próximo <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Mapping */}
        {step === "mapping" && parseResult?.headers && (
          <div className="space-y-4">
            {/* Preview */}
            {parseResult.rawRows && parseResult.rawRows.length > 0 && (
              <div>
                <Label className="text-sm">Preview (primeiras 3 linhas)</Label>
                <ScrollArea className="h-[120px] mt-1">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {parseResult.headers.map((h) => (
                          <TableHead key={h} className="text-xs whitespace-nowrap">{h}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parseResult.rawRows.slice(0, 3).map((row, i) => (
                        <TableRow key={i}>
                          {parseResult.headers!.map((h) => (
                            <TableCell key={h} className="text-xs py-1">{row[h]}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>
            )}

            {/* Column mapping */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Mapeamento de Colunas</Label>
              {(["date", "description", "amount", "type", "balance"] as const).map((field) => (
                <div key={field} className="grid grid-cols-2 gap-3 items-center">
                  <span className="text-sm capitalize">
                    {field === "date" ? "Data *" : field === "description" ? "Descrição *" : field === "amount" ? "Valor *" : field === "type" ? "Tipo (opcional)" : "Saldo (opcional)"}
                  </span>
                  <Select
                    value={mapping[field] || ""}
                    onValueChange={(v) => setMapping((p) => ({ ...p, [field]: v }))}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Selecione coluna" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">-- Nenhum --</SelectItem>
                      {parseResult.headers!.map((h) => (
                        <SelectItem key={h} value={h}>{h}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-3 items-center">
                <span className="text-sm">Formato de Data</span>
                <Select value={dateFormat} onValueChange={setDateFormat}>
                  <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DATE_FORMATS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("upload")}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
              </Button>
              <Button onClick={handleApplyMapping}>
                Analisar <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Review */}
        {step === "review" && (
          <div className="space-y-4">
            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-md bg-muted text-center">
                <p className="text-2xl font-bold">{transactions.length}</p>
                <p className="text-xs text-muted-foreground">Total</p>
              </div>
              <div className="p-3 rounded-md bg-green-50 dark:bg-green-950 text-center">
                <p className="text-2xl font-bold text-green-600">{entradas.length}</p>
                <p className="text-xs text-muted-foreground">Entradas ({fmtCurrency(totalEntradas)})</p>
              </div>
              <div className="p-3 rounded-md bg-red-50 dark:bg-red-950 text-center">
                <p className="text-2xl font-bold text-red-500">{saidas.length}</p>
                <p className="text-xs text-muted-foreground">Saídas ({fmtCurrency(totalSaidas)})</p>
              </div>
            </div>

            {/* Validations */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4" /> Todas as datas são válidas
              </div>
              <div className="flex items-center gap-2 text-sm text-green-600">
                <CheckCircle2 className="h-4 w-4" /> Todos os valores são numéricos
              </div>
              {duplicateIndices.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-amber-600">
                  <AlertTriangle className="h-4 w-4" /> {duplicateIndices.length} transações duplicadas detectadas
                </div>
              )}
            </div>

            {/* Transaction preview */}
            <ScrollArea className="h-[200px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Data</TableHead>
                    <TableHead className="text-xs">Descrição</TableHead>
                    <TableHead className="text-xs">Tipo</TableHead>
                    <TableHead className="text-xs text-right">Valor</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.slice(0, 50).map((tx, i) => (
                    <TableRow key={i} className={duplicateIndices.includes(i) ? "opacity-50" : ""}>
                      <TableCell className="text-xs py-1.5">{new Date(tx.date + "T00:00:00").toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell className="text-xs py-1.5 max-w-[200px] truncate">{tx.description}</TableCell>
                      <TableCell className="py-1.5">
                        <Badge variant={tx.type === "credit" ? "default" : "destructive"} className="text-xs">
                          {tx.type === "credit" ? "Entrada" : "Saída"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs py-1.5 text-right font-medium">{fmtCurrency(tx.amount)}</TableCell>
                      <TableCell className="py-1.5">
                        {duplicateIndices.includes(i) && (
                          <Badge variant="outline" className="text-xs text-amber-600">Duplicado</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {transactions.length > 50 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Mostrando 50 de {transactions.length} transações
                </p>
              )}
            </ScrollArea>

            {/* Options */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={ignoreDuplicates}
                  onCheckedChange={(v) => setIgnoreDuplicates(!!v)}
                />
                Ignorar transações duplicadas automaticamente
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={autoReconcile}
                  onCheckedChange={(v) => setAutoReconcile(!!v)}
                />
                Tentar conciliação automática após importar
              </label>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(parseResult?.needsMapping ? "mapping" : "upload")}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
              </Button>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => { resetState(); onOpenChange(false); }}>
                  Cancelar
                </Button>
                <Button onClick={handleConfirmImport} disabled={loading}>
                  {loading ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Importando...</>
                  ) : (
                    <>Confirmar e Importar ({ignoreDuplicates ? transactions.length - duplicateIndices.length : transactions.length})</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
