import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { addMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { formatCurrency } from "@/utils/formatters";
import { useSalesReport } from "@/hooks/useSalesReport";
import { exportQuotesCsv } from "@/utils/exportQuotesCsv";
import type { Quote } from "@/hooks/useQuotes";
import type { DataTableColumn } from "@/components/shared/types";

interface Props {
  refDate: Date;
  onChangeMonth: (d: Date) => void;
}

const SalesReport = ({ refDate, onChangeMonth }: Props) => {
  const { approved, metrics, isLoading } = useSalesReport(refDate);

  const columns: DataTableColumn<Quote>[] = [
    {
      key: "cliente",
      header: "Cliente",
      render: (q) => (
        <span className="font-medium text-foreground">{q.patient_name || q.lead_name || "—"}</span>
      ),
    },
    { key: "titulo", header: "Título", render: (q) => <span className="text-sm">{q.title}</span> },
    {
      key: "itens",
      header: "Itens",
      align: "right",
      render: (q) => <span className="text-sm tabular-nums text-muted-foreground">{q.item_count ?? 0}</span>,
    },
    {
      key: "data",
      header: "Data",
      render: (q) => <span className="text-sm tabular-nums">{format(new Date(q.created_at), "dd/MM/yyyy")}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (q) => <span className="text-sm font-medium tabular-nums">{formatCurrency(Number(q.total))}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-2">
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => onChangeMonth(addMonths(refDate, -1))} aria-label="Mês anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-[160px] text-center text-sm font-medium capitalize">
          {format(refDate, "MMMM 'de' yyyy", { locale: ptBR })}
        </span>
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => onChangeMonth(addMonths(refDate, 1))} aria-label="Próximo mês">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <DataTable
        data={approved}
        columns={columns}
        getRowId={(q) => q.id}
        title="Relatório de vendas"
        count={approved.length}
        isLoading={isLoading}
        onExport={() => exportQuotesCsv(approved, "vendas.csv")}
        emptyIcon={TrendingUp}
        emptyTitle="Nenhuma venda no período"
        emptyDescription="Orçamentos aprovados no mês aparecem aqui."
      />

      <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-3">
        <span className="text-sm font-medium text-muted-foreground">Total do período</span>
        <span className="font-display text-lg font-bold tabular-nums">{formatCurrency(metrics.faturamento)}</span>
      </div>
    </div>
  );
};

export default SalesReport;
