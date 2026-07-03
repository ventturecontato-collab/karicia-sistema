import { useEffect, useMemo } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { InventoryItem, Supplier, PurchaseOrder } from "@/types/clinic";

const STATUS_OPTIONS = [
  { value: "rascunho", label: "Rascunho" },
  { value: "enviado", label: "Enviado" },
  { value: "aguardando", label: "Aguardando" },
  { value: "recebido", label: "Recebido" },
  { value: "cancelado", label: "Cancelado" },
] as const;

const orderItemSchema = z.object({
  item_id: z.string().min(1, "Selecione um item"),
  quantity: z.coerce.number().min(1, "Quantidade minima: 1"),
  unit_cost: z.coerce.number().min(0, "Custo deve ser >= 0"),
});

const pedidoSchema = z.object({
  supplier_id: z.string().min(1, "Selecione um fornecedor"),
  status: z.string().min(1, "Selecione o status"),
  expected_delivery_date: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
  items: z.array(orderItemSchema).min(1, "Adicione pelo menos um item"),
});

type PedidoFormValues = z.infer<typeof pedidoSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: PurchaseOrder | null;
  items: InventoryItem[];
  suppliers: Supplier[];
  onSubmit: (data: any) => void;
  loading?: boolean;
}

const PedidoFormDialog = ({ open, onOpenChange, order, items, suppliers, onSubmit, loading }: Props) => {
  const isEditing = !!order;

  const form = useForm<PedidoFormValues>({
    resolver: zodResolver(pedidoSchema),
    defaultValues: {
      supplier_id: "",
      status: "rascunho",
      expected_delivery_date: "",
      notes: "",
      items: [{ item_id: "", quantity: 1, unit_cost: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  useEffect(() => {
    if (order && open) {
      form.reset({
        supplier_id: order.supplier_id || "",
        status: order.status || "rascunho",
        expected_delivery_date: order.expected_delivery_date || "",
        notes: order.notes || "",
        items:
          order.items && order.items.length > 0
            ? order.items.map((oi) => ({
                item_id: oi.item_id,
                quantity: oi.quantity,
                unit_cost: oi.unit_cost ?? 0,
              }))
            : [{ item_id: "", quantity: 1, unit_cost: 0 }],
      });
    } else if (!order && open) {
      form.reset({
        supplier_id: "",
        status: "rascunho",
        expected_delivery_date: "",
        notes: "",
        items: [{ item_id: "", quantity: 1, unit_cost: 0 }],
      });
    }
  }, [order, open, form]);

  const watchedItems = form.watch("items");

  const itemTotals = useMemo(
    () =>
      watchedItems.map((item) => {
        const qty = Number(item.quantity) || 0;
        const cost = Number(item.unit_cost) || 0;
        return qty * cost;
      }),
    [watchedItems]
  );

  const totalAmount = useMemo(
    () => itemTotals.reduce((sum, t) => sum + t, 0),
    [itemTotals]
  );

  const handleFormSubmit = (values: PedidoFormValues) => {
    const payload = {
      ...values,
      total_amount: totalAmount,
      items: values.items.map((item, idx) => ({
        ...item,
        total_cost: itemTotals[idx],
      })),
    };
    onSubmit(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">
            {isEditing ? "Editar Pedido de Compra" : "Novo Pedido de Compra"}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
            {/* Supplier and Status */}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField control={form.control} name="supplier_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fornecedor *</FormLabel>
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
              <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem>
                  <FormLabel>Status *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* Expected delivery date */}
            <FormField control={form.control} name="expected_delivery_date" render={({ field }) => (
              <FormItem>
                <FormLabel>Data de Entrega Prevista</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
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

            {/* Dynamic items list */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Itens do Pedido *</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ item_id: "", quantity: 1, unit_cost: 0 })}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Adicionar Item
                </Button>
              </div>

              {fields.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhum item adicionado. Clique em "Adicionar Item" para comecar.
                </p>
              )}

              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid gap-3 sm:grid-cols-[1fr_100px_120px_100px_40px] items-end rounded-lg border bg-muted/30 p-3"
                >
                  {/* Item select */}
                  <FormField
                    control={form.control}
                    name={`items.${index}.item_id`}
                    render={({ field: itemField }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Produto</FormLabel>}
                        <Select value={itemField.value} onValueChange={itemField.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione" />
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
                    )}
                  />

                  {/* Quantity */}
                  <FormField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    render={({ field: qtyField }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Qtd</FormLabel>}
                        <FormControl>
                          <Input type="number" min={1} step={1} {...qtyField} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Unit cost */}
                  <FormField
                    control={form.control}
                    name={`items.${index}.unit_cost`}
                    render={({ field: costField }) => (
                      <FormItem>
                        {index === 0 && <FormLabel>Custo Unit.</FormLabel>}
                        <FormControl>
                          <Input type="number" min={0} step={0.01} {...costField} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Total cost (computed, read-only) */}
                  <div className="space-y-2">
                    {index === 0 && <span className="text-sm font-medium">Total</span>}
                    <div className="flex h-10 items-center rounded-md border bg-muted/50 px-3 text-sm font-medium">
                      R$ {itemTotals[index]?.toFixed(2) ?? "0.00"}
                    </div>
                  </div>

                  {/* Remove button */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => remove(index)}
                    disabled={fields.length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              {form.formState.errors.items?.message && (
                <p className="text-sm font-medium text-destructive">
                  {form.formState.errors.items.message}
                </p>
              )}
            </div>

            {/* Total amount */}
            <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-4">
              <span className="text-sm font-medium">Valor Total do Pedido</span>
              <span className="text-lg font-semibold">
                R$ {totalAmount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Salvar Alteracoes" : "Criar Pedido"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default PedidoFormDialog;
