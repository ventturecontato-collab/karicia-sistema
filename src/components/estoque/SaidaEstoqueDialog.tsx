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
import { Package, AlertTriangle, Loader2 } from "lucide-react";
import type { InventoryItem } from "@/types/clinic";

const SAIDA_REASONS = [
  { value: "uso_procedimento", label: "Uso em Procedimento" },
  { value: "venda", label: "Venda" },
  { value: "amostra", label: "Amostra" },
  { value: "quebra_perda", label: "Quebra / Perda" },
  { value: "vencimento", label: "Vencimento" },
  { value: "transferencia", label: "Transferencia" },
  { value: "outro", label: "Outro" },
] as const;

const saidaSchema = z.object({
  item_id: z.string().min(1, "Selecione um produto"),
  quantity: z.coerce.number().min(1, "Quantidade minima: 1"),
  reason: z.string().min(1, "Selecione o motivo"),
  notes: z.string().optional().or(z.literal("")),
  movement_date: z.string().min(1, "Informe a data"),
});

type SaidaFormValues = z.infer<typeof saidaSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: InventoryItem[];
  onSubmit: (data: SaidaFormValues) => void;
  loading?: boolean;
}

export default function SaidaEstoqueDialog({ open, onOpenChange, items, onSubmit, loading }: Props) {
  const form = useForm<SaidaFormValues>({
    resolver: zodResolver(saidaSchema),
    defaultValues: {
      item_id: "",
      quantity: 1,
      reason: "",
      notes: "",
      movement_date: new Date().toISOString().slice(0, 10),
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        item_id: "",
        quantity: 1,
        reason: "",
        notes: "",
        movement_date: new Date().toISOString().slice(0, 10),
      });
    }
  }, [open, form]);

  const watchItemId = form.watch("item_id");
  const watchQuantity = form.watch("quantity");

  const selectedItem = useMemo(
    () => items.find((i) => i.id === watchItemId) || null,
    [items, watchItemId]
  );

  const isQuantityExceeded = useMemo(
    () => selectedItem !== null && watchQuantity > selectedItem.quantity,
    [selectedItem, watchQuantity]
  );

  const handleFormSubmit = (values: SaidaFormValues) => {
    const item = items.find((i) => i.id === values.item_id);
    if (item && values.quantity > item.quantity) {
      form.setError("quantity", { message: "Quantidade insuficiente" });
      return;
    }
    onSubmit(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Registrar Saida de Estoque</DialogTitle>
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
                <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                  <div>
                    <span className="block text-xs">Qtd. Disponivel</span>
                    <span className="font-medium text-foreground">{selectedItem.quantity} {selectedItem.unit}</span>
                  </div>
                  <div>
                    <span className="block text-xs">Valor Unitario</span>
                    <span className="font-medium text-foreground">
                      {selectedItem.cost_per_unit !== null
                        ? `R$ ${selectedItem.cost_per_unit.toFixed(2)}`
                        : "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Quantity */}
            <FormField control={form.control} name="quantity" render={({ field }) => (
              <FormItem>
                <FormLabel>Quantidade *</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={selectedItem?.quantity ?? undefined}
                    step={1}
                    {...field}
                  />
                </FormControl>
                {isQuantityExceeded && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-destructive">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Quantidade insuficiente (disponivel: {selectedItem!.quantity})
                  </p>
                )}
                <FormMessage />
              </FormItem>
            )} />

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
                    {SAIDA_REASONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
              <Button type="submit" disabled={loading || isQuantityExceeded}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar Saida
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
