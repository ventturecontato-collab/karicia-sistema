import { useState } from "react";
import { ClipboardCheck, Plus, Eye } from "lucide-react";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  useInventoryCounts,
  useCreateCount,
  type InventoryCount,
} from "@/hooks/useInventoryCounts";
import ContagemSessionDialog from "./ContagemSessionDialog";
import type { InventoryItem } from "@/types/clinic";
import type { DataTableColumn, RowAction, StatusTone } from "@/components/shared/types";

interface Props {
  items: InventoryItem[];
  isLoading?: boolean;
}

const STATUS_META: Record<string, { tone: StatusTone; label: string }> = {
  aberta: { tone: "info", label: "Em andamento" },
  finalizada: { tone: "success", label: "Finalizada" },
};

const EstoqueContagem = ({ items, isLoading }: Props) => {
  const { data: counts = [], isLoading: loadingCounts } = useInventoryCounts();
  const createCount = useCreateCount();
  const [active, setActive] = useState<InventoryCount | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openSession = (c: InventoryCount) => {
    setActive(c);
    setDialogOpen(true);
  };

  const handleNew = () => {
    createCount.mutate(
      items.map((i) => ({ id: i.id, quantity: i.quantity })),
      { onSuccess: (count) => openSession(count) },
    );
  };

  const columns: DataTableColumn<InventoryCount>[] = [
    {
      key: "data",
      header: "Iniciada em",
      render: (c) => (
        <span className="text-sm tabular-nums">
          {format(new Date(c.started_at), "dd/MM/yyyy HH:mm")}
        </span>
      ),
    },
    {
      key: "itens",
      header: "Itens",
      align: "right",
      render: (c) => <span className="text-sm tabular-nums">{c.item_count ?? 0}</span>,
    },
    {
      key: "finalizada",
      header: "Finalizada em",
      render: (c) => (
        <span className="text-sm tabular-nums">
          {c.finished_at ? format(new Date(c.finished_at), "dd/MM/yyyy HH:mm") : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (c) => {
        const m = STATUS_META[c.status];
        return <StatusBadge tone={m?.tone} label={m?.label ?? c.status} />;
      },
    },
  ];

  const rowActions: RowAction<InventoryCount>[] = [
    { label: "Abrir", icon: Eye, onClick: openSession },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={handleNew} disabled={createCount.isPending || items.length === 0} className="gap-2">
          <Plus className="h-4 w-4" /> Nova contagem
        </Button>
      </div>

      <DataTable
        data={counts}
        columns={columns}
        getRowId={(c) => c.id}
        title="Contagem de estoque"
        count={counts.length}
        isLoading={isLoading || loadingCounts}
        rowActions={rowActions}
        onRowClick={openSession}
        emptyIcon={ClipboardCheck}
        emptyTitle="Nenhuma contagem registrada"
        emptyDescription="Inicie uma contagem para conferir o estoque físico e gerar ajustes."
      />

      <ContagemSessionDialog open={dialogOpen} onOpenChange={setDialogOpen} count={active} />
    </div>
  );
};

export default EstoqueContagem;
