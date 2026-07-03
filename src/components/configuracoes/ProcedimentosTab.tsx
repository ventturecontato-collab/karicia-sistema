import { useMemo, useState } from "react";
import { Stethoscope, Plus, Pencil, Power } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/utils/formatters";
import {
  useManageDentalProcedures,
  useUpdateDentalProcedure,
} from "@/hooks/useDentalProcedures";
import { exportProceduresCsv } from "@/utils/exportProceduresCsv";
import ProcedureFormDialog from "./ProcedureFormDialog";
import type { DentalProcedureCatalog } from "@/types/dental";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const ProcedimentosTab = () => {
  const { data: procedures = [], isLoading } = useManageDentalProcedures();
  const update = useUpdateDentalProcedure();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DentalProcedureCatalog | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(procedures.map((p) => p.category).filter(Boolean) as string[])).sort(),
    [procedures],
  );

  const filtered = useMemo(() => {
    if (!search) return procedures;
    const s = search.toLowerCase();
    return procedures.filter(
      (p) => p.name.toLowerCase().includes(s) || (p.category || "").toLowerCase().includes(s),
    );
  }, [procedures, search]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (p: DentalProcedureCatalog) => {
    setEditing(p);
    setFormOpen(true);
  };

  const columns: DataTableColumn<DentalProcedureCatalog>[] = [
    {
      key: "nome",
      header: "Nome",
      render: (p) => <span className="font-medium text-foreground">{p.name}</span>,
    },
    {
      key: "categoria",
      header: "Categoria",
      render: (p) =>
        p.category ? (
          <span className="text-sm">{p.category}</span>
        ) : (
          <span className="text-sm text-muted-foreground">Geral</span>
        ),
    },
    {
      key: "duracao",
      header: "Duração",
      align: "right",
      render: (p) => (
        <span className="text-sm tabular-nums text-muted-foreground">
          {p.duration_minutes ?? 30} min
        </span>
      ),
    },
    {
      key: "preco",
      header: "Preço",
      align: "right",
      render: (p) => (
        <span className="text-sm font-medium tabular-nums">
          {p.default_price != null ? formatCurrency(p.default_price) : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (p) => (
        <StatusBadge
          tone={p.is_active === false ? "neutral" : "success"}
          label={p.is_active === false ? "Inativo" : "Ativo"}
        />
      ),
    },
  ];

  const rowActions: RowAction<DentalProcedureCatalog>[] = [
    { label: "Editar", icon: Pencil, onClick: openEdit },
    {
      label: "Desativar",
      icon: Power,
      onClick: (p) => update.mutate({ id: p.id, is_active: false }),
      hidden: (p) => p.is_active === false,
    },
    {
      label: "Ativar",
      icon: Power,
      onClick: (p) => update.mutate({ id: p.id, is_active: true }),
      hidden: (p) => p.is_active !== false,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <Stethoscope className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Procedimentos</h2>
            <p className="text-sm text-muted-foreground">
              Catálogo de procedimentos da clínica usado em consultas e planos.
            </p>
          </div>
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" /> Novo procedimento
        </Button>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(p) => p.id}
        title="Procedimentos"
        count={filtered.length}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nome ou categoria..."
        onExport={() => exportProceduresCsv(filtered)}
        rowActions={rowActions}
        emptyIcon={Stethoscope}
        emptyTitle="Nenhum procedimento"
        emptyDescription="Cadastre os procedimentos oferecidos pela clínica."
      />

      <ProcedureFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        procedure={editing}
        categories={categories}
      />
    </div>
  );
};

export default ProcedimentosTab;
