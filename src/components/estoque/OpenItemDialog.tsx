import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Info } from "lucide-react";
import { addDays, format } from "date-fns";
import type { InventoryItem } from "@/types/clinic";
import { useOpenItem, type NewOpenedItem } from "@/hooks/useOpenedItems";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: InventoryItem[];
}

const today = () => format(new Date(), "yyyy-MM-dd");

/** Atalhos de validade pós-abertura (estética: produtos têm janelas curtas). */
const SHELF_PRESETS = [
  { label: "7 dias", days: 7 },
  { label: "15 dias", days: 15 },
  { label: "30 dias", days: 30 },
];

export default function OpenItemDialog({ open, onOpenChange, items }: Props) {
  const openItem = useOpenItem();
  const [itemId, setItemId] = useState("");
  const [openedAt, setOpenedAt] = useState(today());
  const [expiresAt, setExpiresAt] = useState("");
  const [lot, setLot] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setItemId("");
      setOpenedAt(today());
      setExpiresAt("");
      setLot("");
      setNotes("");
    }
  }, [open]);

  const selected = useMemo(() => items.find((i) => i.id === itemId) || null, [items, itemId]);

  // Pré-preenche lote a partir do item selecionado, se houver.
  useEffect(() => {
    if (selected?.lot_number) setLot(selected.lot_number);
  }, [selected]);

  const applyPreset = (days: number) => {
    setExpiresAt(format(addDays(new Date(openedAt), days), "yyyy-MM-dd"));
  };

  const handleSubmit = () => {
    if (!itemId) return;
    const payload: NewOpenedItem = {
      item_id: itemId,
      opened_at: new Date(openedAt).toISOString(),
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      lot_number: lot || null,
      notes: notes || null,
    };
    openItem.mutate(payload, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Marcar item como aberto</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Produto *</Label>
            <Select value={itemId} onValueChange={setItemId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um produto" />
              </SelectTrigger>
              <SelectContent>
                {items.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name}
                    {i.sku ? ` (${i.sku})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selected && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Saldo atual: <span className="font-medium text-foreground">{selected.quantity} {selected.unit}</span>.
                Marcar como aberto não altera o saldo — apenas registra a unidade em uso e sua validade.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Aberto em *</Label>
              <Input type="date" value={openedAt} onChange={(e) => setOpenedAt(e.target.value)} />
            </div>
            <div>
              <Label>Vence em</Label>
              <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span className="text-xs text-muted-foreground self-center">Validade pós-abertura:</span>
            {SHELF_PRESETS.map((p) => (
              <Button
                key={p.days}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => applyPreset(p.days)}
              >
                {p.label}
              </Button>
            ))}
          </div>

          <div>
            <Label>Lote</Label>
            <Input value={lot} onChange={(e) => setLot(e.target.value)} placeholder="Opcional" />
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={!itemId || openItem.isPending}>
              {openItem.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Marcar aberto
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
