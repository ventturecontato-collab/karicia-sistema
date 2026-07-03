import { useMemo, useState } from "react";
import { ShieldCheck, Plus, Pencil, Power, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  useManageConvenios,
  useUpdateConvenio,
  useSeedConvenios,
  type ConvenioCatalog,
} from "@/hooks/useConvenios";
import { INSURANCE_PROVIDERS } from "@/utils/validators";
import ConvenioFormDialog from "./ConvenioFormDialog";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const ConveniosTab = () => {
  const { data: convenios = [], isLoading } = useManageConvenios();
  const update = useUpdateConvenio();
  const seed = useSeedConvenios();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ConvenioCatalog | null>(null);

  const filtered = useMemo(() => {
    if (!search) return convenios;
    const s = search.toLowerCase();
    return convenios.filter((c) => c.name.toLowerCase().includes(s));
  }, [convenios, search]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: ConvenioCatalog) => {
    setEditing(c);
    setFormOpen(true);
  };

  const loadCommon = () => {
    const names = INSURANCE_PROVIDERS.filter((n) => n !== "Outro") as string[];
    seed.mutate(names);
  };

  const columns: DataTableColumn<ConvenioCatalog>[] = [
    {
      key: "nome",
      header: "Convênio",
      render: (c) => <span className="font-medium text-foreground">{c.name}</span>,
    },
    {
      key: "obs",
      header: "Observações",
      render: (c) =>
        c.notes ? (
          <span className="text-sm text-muted-foreground">{c.notes}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (c) => (
        <StatusBadge
          tone={c.is_active === false ? "neutral" : "success"}
          label={c.is_active === false ? "Inativo" : "Ativo"}
        />
      ),
    },
  ];

  const rowActions: RowAction<ConvenioCatalog>[] = [
    { label: "Editar", icon: Pencil, onClick: openEdit },
    {
      label: "Desativar",
      icon: Power,
      onClick: (c) => update.mutate({ id: c.id, is_active: false }),
      hidden: (c) => c.is_active === false,
    },
    {
      label: "Ativar",
      icon: Power,
      onClick: (c) => update.mutate({ id: c.id, is_active: true }),
      hidden: (c) => c.is_active !== false,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Convênios</h2>
            <p className="text-sm text-muted-foreground">
              Catálogo de convênios da clínica usado no cadastro de pacientes.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {convenios.length === 0 && (
            <Button variant="outline" onClick={loadCommon} disabled={seed.isPending} className="gap-2">
              <Download className="h-4 w-4" /> Carregar comuns
            </Button>
          )}
          <Button onClick={openNew} className="gap-2">
            <Plus className="h-4 w-4" /> Novo convênio
          </Button>
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(c) => c.id}
        title="Convênios"
        count={filtered.length}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nome..."
        rowActions={rowActions}
        emptyIcon={ShieldCheck}
        emptyTitle="Nenhum convênio"
        emptyDescription="Cadastre os convênios aceitos pela clínica (ou use 'Carregar comuns')."
      />

      <ConvenioFormDialog open={formOpen} onOpenChange={setFormOpen} convenio={editing} />
    </div>
  );
};

export default ConveniosTab;
