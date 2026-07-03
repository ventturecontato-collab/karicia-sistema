import { useMemo, useState } from "react";
import { Receipt, Plus, Pencil, Trash2, Send, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/utils/formatters";
import {
  useQuotes,
  useUpdateQuoteStatus,
  useApproveQuote,
  useDeleteQuote,
  QUOTE_STATUS_META,
  type Quote,
  type QuoteStatus,
} from "@/hooks/useQuotes";
import { exportQuotesCsv } from "@/utils/exportQuotesCsv";
import QuoteFormDialog from "./QuoteFormDialog";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const FILTERS: { key: string; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "rascunho", label: "Rascunho" },
  { key: "enviado", label: "Enviado" },
  { key: "aprovado", label: "Aprovado" },
  { key: "recusado", label: "Recusado" },
];

const QuotesList = () => {
  const { data: quotes = [], isLoading } = useQuotes();
  const updateStatus = useUpdateQuoteStatus();
  const approveQuote = useApproveQuote();
  const deleteQuote = useDeleteQuote();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("todos");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Quote | null>(null);

  const filtered = useMemo(() => {
    let r = quotes;
    if (filter !== "todos") r = r.filter((q) => q.status === filter);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(
        (q) =>
          (q.patient_name || "").toLowerCase().includes(s) ||
          (q.lead_name || "").toLowerCase().includes(s) ||
          (q.title || "").toLowerCase().includes(s),
      );
    }
    return r;
  }, [quotes, filter, search]);

  const openNew = () => { setEditingId(null); setFormOpen(true); };
  const openEdit = (q: Quote) => { setEditingId(q.id); setFormOpen(true); };

  const columns: DataTableColumn<Quote>[] = [
    {
      key: "cliente",
      header: "Cliente",
      render: (q) => (
        <div className="min-w-0">
          <span className="block truncate font-medium text-foreground">
            {q.patient_name || q.lead_name || "—"}
          </span>
          <span className="text-xs text-muted-foreground">{q.lead_name ? "Lead" : "Paciente"}</span>
        </div>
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
      key: "total",
      header: "Total",
      align: "right",
      render: (q) => <span className="text-sm font-medium tabular-nums">{formatCurrency(Number(q.total))}</span>,
    },
    {
      key: "validade",
      header: "Validade",
      render: (q) => (
        <span className="text-sm tabular-nums">
          {q.valid_until ? format(new Date(q.valid_until), "dd/MM/yyyy") : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (q) => {
        const m = QUOTE_STATUS_META[q.status];
        return <StatusBadge tone={m.tone} label={m.label} />;
      },
    },
  ];

  const setStatus = (q: Quote, status: QuoteStatus) => updateStatus.mutate({ id: q.id, status });

  const rowActions: RowAction<Quote>[] = [
    { label: "Editar", icon: Pencil, onClick: openEdit },
    { label: "Marcar enviado", icon: Send, onClick: (q) => setStatus(q, "enviado"), hidden: (q) => q.status !== "rascunho" },
    { label: "Aprovar", icon: CheckCircle2, onClick: (q) => approveQuote.mutate(q), hidden: (q) => q.status === "aprovado" || q.status === "recusado" },
    { label: "Recusar", icon: XCircle, onClick: (q) => setStatus(q, "recusado"), hidden: (q) => q.status === "aprovado" || q.status === "recusado" },
    { label: "Excluir", icon: Trash2, destructive: true, onClick: (q) => setToDelete(q) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                filter === f.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" /> Novo orçamento
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(q) => q.id}
        title="Orçamentos"
        count={filtered.length}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por cliente ou título..."
        onExport={() => exportQuotesCsv(filtered)}
        rowActions={rowActions}
        onRowClick={openEdit}
        emptyIcon={Receipt}
        emptyTitle="Nenhum orçamento"
        emptyDescription="Crie orçamentos para leads e pacientes. Aprovar não lança no financeiro (em breve)."
      />

      <QuoteFormDialog open={formOpen} onOpenChange={setFormOpen} editingId={editingId} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir orçamento?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (toDelete) deleteQuote.mutate(toDelete.id); setToDelete(null); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default QuotesList;
