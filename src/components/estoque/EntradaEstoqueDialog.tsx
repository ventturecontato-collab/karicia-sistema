import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Package, Loader2 } from "lucide-react";
import type { InventoryItem, Supplier } from "@/types/clinic";

const ENTRADA_REASONS = [
  { value: "compra", label: "Compra" },
  { value: "doacao", label: "Doacao" },
  { value: "devolucao", label: "Devolucao" },
  { value: "transferencia", label: "Transferencia" },
  { value: "ajuste", label: "Ajuste" },
  { value: "outro", label: "Outro" },
] as const;

const entradaSchema = z.object({
  item_id: z.string().min(1, "Selecione um produto"),
  quantity: z.coerce.number().min(1, "Quantidade minima: 1"),
  unit_cost: z.coerce.number().min(0, "Custo deve ser maior ou igual a 0"),
  reason: z.string().min(1, "Selecione o motivo"),
  lot_number: z.string().optional().or(z.literal("")),
  expiry_date: z.string().optional().or(z.literal("")),
  supplier_id: z.string().optional().or(z.literal("")),
  invoice_number: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
  movement_date: z.string().min(1, "Informe a data"),
});

type EntradaFormValues = z.infer<typeof entradaSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: InventoryItem[];
  suppliers: Supplier[];
  onSubmit: (data: EntradaFormValues) => void;
  loading?: boolean;
}

export default function EntradaEstoqueDialog({ open, onOpenChange, items, suppliers, onSubmit, loading }: Props) {
  const form = useForm<EntradaFormValues>({
    resolver: zodResolver(entradaSchema),
    defaultValues: {
      item_id: "",
      quantity: 1,
      unit_cost: 0,
      reason: "",
      lot_number: "",
      expiry_date: "",
      supplier_id: "",
      invoice_number: "",
      notes: "",
      movement_date: new Date().toISOString().slice(0, 10),
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        item_id: "",
        quantity: 1,
        unit_cost: 0,
        reason: "",
        lot_number: "",
        expiry_date: "",
        supplier_id: "",
        invoice_number: "",
        notes: "",
        movement_date: new Date().toISOString().slice(0, 10),
      });
    }
  }, [open, form]);

  const watchItemId = form.watch("item_id");
  const watchQuantity = form.watch("quantity");
  const watchUnitCost = form.watch("unit_cost");
  const watchReason = form.watch("reason");

  const selectedItem = useMemo(
    () => items.find((i) => i.id === watchItemId) || null,
    [items, watchItemId]
  );

  const totalCost = useMemo(
    () => (watchQuantity || 0) * (watchUnitCost || 0),
    [watchQuantity, watchUnitCost]
  );

  // Pre-fill unit_cost when item is selected
  useEffect(() => {
    if (selectedItem && selectedItem.cost_per_unit !== null) {
      form.setValue("unit_cost", selectedItem.cost_per_unit);
    }
  }, [selectedItem, form]);

  const handleFormSubmit = (values: EntradaFormValues) => {
    onSubmit(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Registrar Entrada de Estoque</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
            {/* Product select */}
            <FormField control={form.control} name="item_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Produto *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione um produto" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} {item.sku ? `(${item.sku})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />

            {/* Selected item info card */}
            {selectedItem && (
              <div className="rounded-lg border bg-muted/50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-sm">{selectedItem.name}</span>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm text-muted-foreground">
                  <div>
                    <span className="block text-xs">Codigo/SKU</span>
                    <span className="font-medium text-foreground">{selectedItem.sku || "N/A"}</span>
                  </div>
                  <div>
                    <span className="block text-xs">Qtd. Atual</span>
                    <span className="font-medium text-foreground">{selectedItem.quantity} {selectedItem.unit}</span>
                  </div>
                  <div>
                    <span className="block text-xs">Custo Unit.</span>
                    <span className="font-medium text-foreground">
                      {selectedItem.cost_per_unit !== null
                        ? `R$ ${selectedItem.cost_per_unit.toFixed(2)}`
                        : "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Quantity and unit cost */}
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField control={form.control} name="quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel>Quantidade *</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} step={1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="unit_cost" render={({ field }) => (
                <FormItem>
                  <FormLabel>Custo Unitario *</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={0.01} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="space-y-2">
                <span className="text-sm font-medium">Custo Total</span>
                <div className="flex h-10 items-center rounded-md border bg-muted/50 px-3 text-sm font-medium">
                  R$ {totalCost.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Reason */}
            <FormField control={form.control} name="reason" render={({ field }) => (
              <FormItem>
                <FormLabel>Motivo *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o motivo" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ENTRADA_REASONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />

            {/* Lot number and expiry date */}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField control={form.control} name="lot_number" render={({ field }) => (
                <FormItem>
                  <FormLabel>Numero do Lote</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Ex: LOT-2024-001" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="expiry_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data de Validade</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* Supplier (only when reason = compra) */}
            {watchReason === "compra" && (
              <FormField control={form.control} name="supplier_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fornecedor</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o fornecedor" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {/* Invoice number */}
            <FormField control={form.control} name="invoice_number" render={({ field }) => (
              <FormItem>
                <FormLabel>Numero da Nota Fiscal</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Ex: NF-001234" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            {/* Notes */}
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormLabel>Observacoes</FormLabel>
                <FormControl>
                  <Textarea {...field} placeholder="Notas ou detalhes adicionais..." rows={3} maxLength={500} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            {/* Movement date */}
            <FormField control={form.control} name="movement_date" render={({ field }) => (
              <FormItem>
                <FormLabel>Data da Movimentacao *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            {/* Footer */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar Entrada
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
