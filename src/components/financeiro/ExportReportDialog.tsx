import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FileText, Table2, FileSpreadsheet, Loader2, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { exportFinancialPdf } from "@/utils/exportPdf";
import { exportFinancialExcel } from "@/utils/exportExcel";
import { exportFinancialCsv } from "@/utils/exportCsv";
import type { FinancialMetrics, FinancialFilters } from "@/hooks/useFinancial";
import type { FinancialTransaction } from "@/types/clinic";

type Format = "pdf" | "excel" | "csv";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  filters: FinancialFilters;
  metrics?: FinancialMetrics;
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
}

const FORMAT_OPTIONS: { value: Format; label: string; description: string; icon: React.ElementType }[] = [
  { value: "pdf", label: "PDF", description: "Relatório visual formatado", icon: FileText },
  { value: "excel", label: "Excel", description: "Planilha com múltiplas abas", icon: FileSpreadsheet },
  { value: "csv", label: "CSV", description: "Dados brutos para análise", icon: Table2 },
];

export default function ExportReportDialog({ open, onOpenChange, filters, metrics, categoryBreakdown }: Props) {
  const [format, setFormat] = useState<Format>("pdf");
  const [applyFilters, setApplyFilters] = useState(true);
  const [loading, setLoading] = useState(false);
  const { profile } = useAuth();

  const dateFrom = filters.dateFrom;
  const dateTo = filters.dateTo;
  const fromFormatted = new Date(dateFrom + "T12:00:00").toLocaleDateString("pt-BR");
  const toFormatted = new Date(dateTo + "T12:00:00").toLocaleDateString("pt-BR");

  const filterLabels: string[] = [];
  if (filters.type && filters.type !== "todos") filterLabels.push(`Tipo: ${filters.type === "receita" ? "Entradas" : "Saídas"}`);
  if (filters.status && filters.status !== "todos") filterLabels.push(`Status: ${filters.status}`);
  if (filters.category) filterLabels.push(`Categoria: ${filters.category}`);

  async function fetchAllTransactions(): Promise<FinancialTransaction[]> {
    if (!profile?.clinic_id) return [];
    const pageSize = 1000;
    let page = 0;
    let allData: FinancialTransaction[] = [];
    let hasMore = true;

    while (hasMore) {
      let query = supabase
        .from("financial_transactions")
        .select("*")
        .eq("clinic_id", profile.clinic_id)
        .gte("date", dateFrom)
        .lte("date", dateTo)
        .order("date", { ascending: false });

      if (applyFilters) {
        if (filters.type && filters.type !== "todos") query = query.eq("type", filters.type);
        if (filters.category) query = query.eq("category", filters.category);
        if (filters.status && filters.status !== "todos") query = query.eq("status", filters.status);
      }

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);
      const { data, error } = await query;
      if (error) throw error;
      allData = allData.concat((data || []) as FinancialTransaction[]);
      hasMore = (data?.length || 0) === pageSize;
      page++;
    }
    return allData;
  }

  async function handleExport() {
    setLoading(true);
    try {
      const transactions = await fetchAllTransactions();
      const clinicName = profile?.full_name || "Clínica";
      const safeMetrics = metrics || {
        totalRevenue: 0, totalEntries: 0, totalExits: 0,
        entryCount: 0, exitCount: 0, ticketMedio: 0, revenueChange: 0,
      };

      switch (format) {
        case "pdf":
          exportFinancialPdf({
            transactions,
            metrics: safeMetrics,
            clinicName,
            periodLabel: `${fromFormatted} a ${toFormatted}`,
            dateFrom,
            dateTo,
          });
          break;
        case "excel":
          exportFinancialExcel({
            transactions,
            metrics: safeMetrics,
            categoryBreakdown,
            dateFrom,
            dateTo,
          });
          break;
        case "csv":
          exportFinancialCsv(transactions, dateFrom, dateTo);
          break;
      }

      toast.success("Relatório exportado com sucesso!");
      onOpenChange(false);
    } catch (err) {
      console.error("Export error:", err);
      toast.error("Erro ao exportar relatório");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" /> Exportar Relatório Financeiro
          </DialogTitle>
          <DialogDescription>
            Período: {fromFormatted} a {toFormatted}
            {filterLabels.length > 0 && (
              <span className="block mt-1 text-xs">Filtros: {filterLabels.join(" | ") || "Nenhum"}</span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-sm font-medium mb-2 block">Selecione o formato</Label>
            <div className="grid grid-cols-3 gap-3">
              {FORMAT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = format === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormat(opt.value)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 transition-all text-center",
                      selected
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border hover:border-muted-foreground/40"
                    )}
                  >
                    <Icon className="h-6 w-6" />
                    <span className="text-sm font-semibold">{opt.label}</span>
                    <span className="text-[10px] leading-tight text-muted-foreground">{opt.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="apply-filters"
              checked={applyFilters}
              onCheckedChange={(v) => setApplyFilters(!!v)}
            />
            <Label htmlFor="apply-filters" className="text-sm cursor-pointer">
              Aplicar filtros atuais
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleExport} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
            Exportar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
