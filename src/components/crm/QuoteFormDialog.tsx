import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/useDebounce";
import { usePatients } from "@/hooks/usePatients";
import { useLeads } from "@/hooks/useLeads";
import { useDentalProcedures } from "@/hooks/useDentalProcedures";
import { formatCurrency, formatCurrencyInput, parseCurrencyInput } from "@/utils/formatters";
import {
  useSaveQuote,
  useQuote,
  computeTotals,
  type Quote,
  type QuoteItem,
} from "@/hooks/useQuotes";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Quando setado, edita; senão cria novo. */
  editingId?: string | null;
}

type Target = "lead" | "patient";
type DraftItem = { procedure_id: string | null; description: string; quantity: number; priceInput: string };

const emptyItem = (): DraftItem => ({ procedure_id: null, description: "", quantity: 1, priceInput: "" });

const QuoteFormDialog = ({ open, onOpenChange, editingId }: Props) => {
  const save = useSaveQuote();
  const { data: editing } = useQuote(editingId || undefined);
  const { data: procedures = [] } = useDentalProcedures();

  const [target, setTarget] = useState<Target>("lead");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string>("");

  const [title, setTitle] = useState("Orçamento");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [discountPct, setDiscountPct] = useState("");
  const [discountVal, setDiscountVal] = useState("");
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);

  const { data: leadRes } = useLeads({ search: debounced, pageSize: 8 }, { enabled: open && target === "lead" && !selectedId });
  const { data: patientRes } = usePatients(debounced, "todos", "todos", "name", 0, 8);
  const leadOptions = leadRes?.data ?? [];
  const patientOptions = target === "patient" && open && !selectedId ? patientRes?.data ?? [] : [];

  // Carrega dados ao editar
  useEffect(() => {
    if (!open) return;
    if (editing?.quote) {
      const q = editing.quote;
      setTarget(q.lead_id ? "lead" : "patient");
      setSelectedId(q.lead_id || q.patient_id || null);
      setSelectedName(q.lead_name || q.patient_name || "Cliente");
      setTitle(q.title);
      setValidUntil(q.valid_until || "");
      setNotes(q.notes || "");
      setDiscountPct(q.discount_percent ? String(q.discount_percent) : "");
      setDiscountVal(q.discount_value ? formatCurrencyInput(String(Math.round(q.discount_value * 100))) : "");
      setItems(
        editing.items.length
          ? editing.items.map((it) => ({
              procedure_id: it.procedure_id,
              description: it.description,
              quantity: it.quantity,
              priceInput: formatCurrencyInput(String(Math.round(Number(it.unit_price) * 100))),
            }))
          : [emptyItem()],
      );
    } else if (!editingId) {
      // novo
      setTarget("lead");
      setSelectedId(null);
      setSelectedName("");
      setSearch("");
      setTitle("Orçamento");
      setValidUntil("");
      setNotes("");
      setDiscountPct("");
      setDiscountVal("");
      setItems([emptyItem()]);
    }
  }, [open, editing, editingId]);

  const setItem = (i: number, patch: Partial<DraftItem>) =>
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const onPickProcedure = (i: number, procId: string) => {
    const proc = procedures.find((p) => p.id === procId);
    if (!proc) return;
    setItem(i, {
      procedure_id: proc.id,
      description: proc.name,
      priceInput: formatCurrencyInput(String(Math.round((proc.default_price || 0) * 100))),
    });
  };

  const itemsForCalc = items.map((it) => ({ quantity: it.quantity, unit_price: parseCurrencyInput(it.priceInput) }));
  const { subtotal, total } = useMemo(
    () => computeTotals(itemsForCalc, Number(discountPct) || 0, parseCurrencyInput(discountVal)),
    [items, discountPct, discountVal],
  );

  const canSave = !!selectedId && title.trim() && items.some((it) => it.description.trim());

  const handleSave = () => {
    if (!canSave) return;
    const cleanItems: QuoteItem[] = items
      .filter((it) => it.description.trim())
      .map((it, idx) => {
        const unit = parseCurrencyInput(it.priceInput);
        return {
          procedure_id: it.procedure_id,
          description: it.description.trim(),
          quantity: Number(it.quantity) || 1,
          unit_price: unit,
          total: (Number(it.quantity) || 1) * unit,
          sort_order: idx,
        };
      });
    save.mutate(
      {
        id: editingId || undefined,
        quote: {
          patient_id: target === "patient" ? selectedId : null,
          lead_id: target === "lead" ? selectedId : null,
          title: title.trim(),
          valid_until: validUntil || null,
          notes: notes.trim() || null,
          discount_percent: Number(discountPct) || 0,
          discount_value: parseCurrencyInput(discountVal),
        },
        items: cleanItems,
      },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  const pickerOptions = target === "lead" ? leadOptions : patientOptions;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">{editingId ? "Editar orçamento" : "Novo orçamento"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Cliente */}
          <div className="space-y-2">
            <Label>Cliente *</Label>
            {selectedId ? (
              <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
                <span className="text-sm font-medium">{selectedName}</span>
                <Button variant="ghost" size="sm" onClick={() => { setSelectedId(null); setSearch(""); }}>
                  Trocar
                </Button>
              </div>
            ) : (
              <>
                <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
                  {(["lead", "patient"] as Target[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => { setTarget(t); setSearch(""); }}
                      className={cn(
                        "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                        target === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t === "lead" ? "Lead" : "Paciente"}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`Buscar ${target === "lead" ? "lead" : "paciente"}...`}
                    className="pl-9"
                  />
                </div>
                {debounced && (
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-1">
                    {pickerOptions.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">Nenhum resultado.</p>
                    ) : (
                      pickerOptions.map((o: { id: string; full_name?: string; name?: string }) => {
                        const nm = o.full_name || o.name || "—";
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => { setSelectedId(o.id); setSelectedName(nm); }}
                            className="block w-full truncate rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                          >
                            {nm}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Título + validade */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Válido até</Label>
              <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
          </div>

          {/* Itens */}
          <div className="space-y-2">
            <Label>Itens</Label>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] items-end gap-2 rounded-lg border p-2">
                <div className="space-y-1">
                  <Select
                    value={it.procedure_id ?? "__free__"}
                    onValueChange={(v) => (v === "__free__" ? setItem(i, { procedure_id: null }) : onPickProcedure(i, v))}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Procedimento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__free__">Item livre</SelectItem>
                      {procedures.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={it.description}
                    onChange={(e) => setItem(i, { description: e.target.value })}
                    placeholder="Descrição"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="w-14 space-y-1">
                  <span className="text-[10px] text-muted-foreground">Qtd</span>
                  <Input
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) => setItem(i, { quantity: Number(e.target.value) })}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="w-24 space-y-1">
                  <span className="text-[10px] text-muted-foreground">Preço</span>
                  <Input
                    value={it.priceInput}
                    onChange={(e) => setItem(i, { priceInput: formatCurrencyInput(e.target.value) })}
                    placeholder="0,00"
                    className="h-8 text-xs"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive"
                  onClick={() => setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setItems((p) => [...p, emptyItem()])}>
              <Plus className="h-3.5 w-3.5" /> Adicionar item
            </Button>
          </div>

          {/* Descontos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Desconto (%)</Label>
              <Input type="number" min={0} max={100} value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label>Desconto (R$)</Label>
              <Input value={discountVal} onChange={(e) => setDiscountVal(formatCurrencyInput(e.target.value))} placeholder="0,00" />
            </div>
          </div>

          {/* Totais */}
          <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatCurrency(total)}</span>
            </div>
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!canSave || save.isPending} className="gap-1.5">
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Salvar" : "Criar orçamento"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuoteFormDialog;
