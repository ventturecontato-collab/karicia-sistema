import { useState, useMemo } from "react";
import { FlaskConical, Plus, CheckCircle, Trash2 } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDate } from "@/utils/formatters";
import {
  useOpenedItems,
  useUpdateOpenedItemStatus,
  type OpenedItem,
} from "@/hooks/useOpenedItems";
import OpenItemDialog from "./OpenItemDialog";
import type { InventoryItem } from "@/types/clinic";
import type { DataTableColumn, RowAction, StatusTone } from "@/components/shared/types";

interface Props {
  items: InventoryItem[];
  isLoading?: boolean;
}

const STATUS_META: Record<string, { tone: StatusTone; label: string }> = {
  em_uso: { tone: "info", label: "Em uso" },
  finalizado: { tone: "neutral", label: "Finalizado" },
  descartado: { tone: "danger", label: "Descartado" },
};

/** Validade pós-abertura → tom do badge (só para itens em uso). */
function expiryBadge(row: OpenedItem) {
  if (!row.expires_at) return { tone: "neutral" as StatusTone, label: "Sem validade" };
  const days = differenceInCalendarDays(new Date(row.expires_at), new Date());
  if (days < 0) return { tone: "danger" as StatusTone, label: "Vencido" };
  if (days <= 7) return { tone: "warning" as StatusTone, label: `Vence em ${days}d` };
  return { tone: "success" as StatusTone, label: `${days}d restantes` };
}

const EstoqueItensAbertos = ({ items, isLoading }: Props) => {
  const { data: rows = [], isLoading: loadingRows } = useOpenedItems();
  const updateStatus = useUpdateOpenedItemStatus();
  const [dialogOpen, setDialogOpen] = useState(false);

  // Em uso primeiro; depois finalizados/descartados.
  const sorted = useMemo(() => {
    const order = { em_uso: 0, finalizado: 1, descartado: 2 } as Record<string, number>;
    return [...rows].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  }, [rows]);

  const columns: DataTableColumn<OpenedItem>[] = [
    {
      key: "item",
      header: "Produto",
      render: (r) => (
        <span className="font-medium text-foreground">{r.item?.name ?? "—"}</span>
      ),
    },
    {
      key: "lote",
      header: "Lote",
      render: (r) =>
        r.lot_number ? (
          <span className="text-sm tabular-nums">{r.lot_number}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "aberto",
      header: "Aberto em",
      render: (r) => <span className="text-sm tabular-nums">{formatDate(r.opened_at)}</span>,
    },
    {
      key: "vence",
      header: "Vence em",
      render: (r) => (
        <span className="text-sm tabular-nums">
          {r.expires_at ? formatDate(r.expires_at) : "—"}
        </span>
      ),
    },
    {
      key: "validade",
      header: "Validade",
      render: (r) => {
        if (r.status !== "em_uso") {
          const m = STATUS_META[r.status];
          return <StatusBadge tone={m.tone} label={m.label} />;
        }
        const b = expiryBadge(r);
        return <StatusBadge tone={b.tone} label={b.label} />;
      },
    },
  ];

  const rowActions: RowAction<OpenedItem>[] = [
    {
      label: "Finalizar",
      icon: CheckCircle,
      onClick: (r) => updateStatus.mutate({ id: r.id, status: "finalizado" }),
      hidden: (r) => r.status !== "em_uso",
    },
    {
      label: "Descartar",
      icon: Trash2,
      destructive: true,
      onClick: (r) => updateStatus.mutate({ id: r.id, status: "descartado" }),
      hidden: (r) => r.status !== "em_uso",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Marcar item aberto
        </Button>
      </div>

      <DataTable
        data={sorted}
        columns={columns}
        getRowId={(r) => r.id}
        title="Itens abertos"
        count={sorted.length}
        isLoading={isLoading || loadingRows}
        rowActions={rowActions}
        rowAccent={(r) => {
          if (r.status !== "em_uso") return undefined;
          const b = expiryBadge(r);
          return b.tone === "danger" ? "#ef4444" : b.tone === "warning" ? "#f59e0b" : undefined;
        }}
        emptyIcon={FlaskConical}
        emptyTitle="Nenhum item aberto"
        emptyDescription="Marque frascos/produtos abertos para controlar a validade pós-abertura."
      />

      <OpenItemDialog open={dialogOpen} onOpenChange={setDialogOpen} items={items} />
    </div>
  );
};

export default EstoqueItensAbertos;
