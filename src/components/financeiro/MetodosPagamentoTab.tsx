import { useState } from "react";
import { CreditCard, Plus, Pencil, Power } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  usePaymentMethods,
  useCreatePaymentMethod,
  useUpdatePaymentMethod,
  type PaymentMethod,
  type PaymentMethodKind,
} from "@/hooks/usePaymentMethods";
import type { DataTableColumn, RowAction } from "@/components/shared/types";

const KIND_LABELS: Record<PaymentMethodKind, string> = {
  dinheiro: "Dinheiro",
  pix: "PIX",
  cartao_credito: "Cartão de crédito",
  cartao_debito: "Cartão de débito",
  boleto: "Boleto",
  transferencia: "Transferência",
  plano_saude: "Plano de saúde",
  outro: "Outro",
};

const KINDS = Object.keys(KIND_LABELS) as PaymentMethodKind[];

const MetodosPagamentoTab = () => {
  const { data: methods = [], isLoading } = usePaymentMethods(false);
  const create = useCreatePaymentMethod();
  const update = useUpdatePaymentMethod();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PaymentMethodKind>("outro");

  const openNew = () => {
    setEditing(null);
    setName("");
    setKind("outro");
    setOpen(true);
  };
  const openEdit = (m: PaymentMethod) => {
    setEditing(m);
    setName(m.name);
    setKind(m.kind);
    setOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editing) {
      update.mutate({ id: editing.id, name: name.trim(), kind }, { onSuccess: () => setOpen(false) });
    } else {
      create.mutate({ name: name.trim(), kind }, { onSuccess: () => setOpen(false) });
    }
  };

  const columns: DataTableColumn<PaymentMethod>[] = [
    {
      key: "nome",
      header: "Nome",
      render: (m) => <span className="font-medium text-foreground">{m.name}</span>,
    },
    {
      key: "tipo",
      header: "Tipo",
      render: (m) => <span className="text-sm text-muted-foreground">{KIND_LABELS[m.kind] ?? m.kind}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      render: (m) => (
        <StatusBadge tone={m.is_active ? "success" : "neutral"} label={m.is_active ? "Ativo" : "Inativo"} />
      ),
    },
  ];

  const rowActions: RowAction<PaymentMethod>[] = [
    { label: "Editar", icon: Pencil, onClick: openEdit },
    {
      label: "Desativar",
      icon: Power,
      onClick: (m) => update.mutate({ id: m.id, is_active: false }),
      hidden: (m) => !m.is_active,
    },
    {
      label: "Ativar",
      icon: Power,
      onClick: (m) => update.mutate({ id: m.id, is_active: true }),
      hidden: (m) => m.is_active,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Formas de pagamento usadas nos lançamentos financeiros.
        </p>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" /> Novo método
        </Button>
      </div>

      <DataTable
        data={methods}
        columns={columns}
        getRowId={(m) => m.id}
        title="Métodos de pagamento"
        count={methods.length}
        isLoading={isLoading}
        rowActions={rowActions}
        emptyIcon={CreditCard}
        emptyTitle="Nenhum método cadastrado"
        emptyDescription="Cadastre as formas de pagamento aceitas pela clínica."
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editing ? "Editar método" : "Novo método de pagamento"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pm-name">Nome *</Label>
              <Input
                id="pm-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cartão de crédito"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pm-kind">Tipo</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as PaymentMethodKind)}>
                <SelectTrigger id="pm-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {KIND_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave} disabled={!name.trim() || create.isPending || update.isPending}>
                {editing ? "Salvar" : "Criar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MetodosPagamentoTab;
