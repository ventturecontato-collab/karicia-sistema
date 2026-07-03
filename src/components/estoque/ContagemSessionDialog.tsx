import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCreateMovement } from "@/hooks/useInventory";
import {
  useCountItems,
  useSaveCountItem,
  useFinishCount,
  type InventoryCount,
  type InventoryCountItem,
} from "@/hooks/useInventoryCounts";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: InventoryCount | null;
}

const diff = (it: InventoryCountItem) =>
  it.counted_qty == null ? null : it.counted_qty - it.expected_qty;

export default function ContagemSessionDialog({ open, onOpenChange, count }: Props) {
  const { data: items = [], isLoading } = useCountItems(open ? count?.id : undefined);
  const saveItem = useSaveCountItem();
  const finishCount = useFinishCount();
  const createMovement = useCreateMovement();

  // Buffer local dos inputs (string) p/ não disparar save a cada tecla.
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (open) setDraft({});
  }, [open, count?.id]);

  const finalized = count?.status === "finalizada";

  const divergent = useMemo(
    () => items.filter((it) => it.counted_qty != null && it.counted_qty !== it.expected_qty),
    [items],
  );
  const pending = useMemo(() => items.filter((it) => it.counted_qty == null), [items]);

  const commitItem = (it: InventoryCountItem) => {
    const raw = draft[it.id];
    if (raw == null || raw === "") return;
    const n = Math.max(0, Math.floor(Number(raw)));
    if (Number.isNaN(n) || n === it.counted_qty) return;
    saveItem.mutate({ id: it.id, counted_qty: n });
  };

  /** Aplica os ajustes: cada divergência vira um movimento entrada/saída reason=ajuste. */
  const handleApply = async () => {
    if (!divergent.length) return;
    setApplying(true);
    try {
      for (const it of divergent) {
        const d = diff(it)!;
        await createMovement.mutateAsync({
          item_id: it.item_id,
          movement_type: d > 0 ? "entrada" : "saida",
          quantity: Math.abs(d),
          reason: "ajuste",
          notes: `Ajuste de contagem (esperado ${it.expected_qty}, contado ${it.counted_qty})`,
          movement_date: new Date().toISOString().slice(0, 10),
          unit_cost: null,
          total_cost: null,
          lot_number: null,
          expiry_date: null,
          supplier_id: null,
          invoice_number: null,
          invoice_url: null,
          performed_by: null,
          related_consultation_id: null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any);
      }
      if (count) await finishCount.mutateAsync(count.id);
      onOpenChange(false);
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">
            Contagem de estoque
            {finalized && <span className="ml-2 text-sm font-normal text-muted-foreground">(finalizada)</span>}
          </DialogTitle>
        </DialogHeader>

        {/* Resumo */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <p className="text-xs text-muted-foreground">Itens</p>
            <p className="font-display text-xl font-bold">{items.length}</p>
          </div>
          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <p className="text-xs text-muted-foreground">Pendentes</p>
            <p className="font-display text-xl font-bold">{pending.length}</p>
          </div>
          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <p className="text-xs text-muted-foreground">Divergências</p>
            <p className={cn("font-display text-xl font-bold", divergent.length ? "text-amber-600" : "text-emerald-600")}>
              {divergent.length}
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2 py-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Esperado</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead className="text-right">Divergência</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((it) => {
                  const d = diff(it);
                  return (
                    <TableRow key={it.id}>
                      <TableCell className="font-medium">
                        {it.item?.name ?? "—"}
                        {it.item?.unit ? <span className="text-muted-foreground"> ({it.item.unit})</span> : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{it.expected_qty}</TableCell>
                      <TableCell className="text-right">
                        {finalized ? (
                          <span className="tabular-nums">{it.counted_qty ?? "—"}</span>
                        ) : (
                          <Input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            className="h-8 w-24 text-right tabular-nums ml-auto"
                            value={draft[it.id] ?? (it.counted_qty != null ? String(it.counted_qty) : "")}
                            onChange={(e) => setDraft((p) => ({ ...p, [it.id]: e.target.value }))}
                            onBlur={() => commitItem(it)}
                          />
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {d == null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : d === 0 ? (
                          <span className="text-emerald-600">0</span>
                        ) : (
                          <span className={d > 0 ? "text-emerald-600" : "text-red-600"}>
                            {d > 0 ? `+${d}` : d}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {!finalized && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {divergent.length ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  {divergent.length} divergência{divergent.length === 1 ? "" : "s"} gerará{divergent.length === 1 ? "" : "ão"} ajuste de estoque
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Sem divergências
                </>
              )}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Fechar
              </Button>
              <Button onClick={handleApply} disabled={applying || !divergent.length}>
                {applying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Aplicar ajustes e finalizar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
