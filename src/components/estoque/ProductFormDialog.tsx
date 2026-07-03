import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
import type { InventoryItem } from "@/types/clinic";

const CATEGORY_OPTIONS = [
  "Resinas Compostas",
  "Cimentos e Adesivos",
  "Limas Endodônticas",
  "Materiais de Moldagem",
  "Anestésicos e Agulhas",
  "Materiais de Ortodontia",
  "Implantes e Componentes",
  "Instrumentais Rotatórios",
  "Materiais de Prótese",
  "Descartáveis",
  "EPI e Biossegurança",
  "Radiologia Odontológica",
  "Materiais de Clareamento",
  "Medicamentos",
  "Outros",
] as const;

const UNIT_OPTIONS = [
  { value: "un", label: "Unidade (un)" },
  { value: "cx", label: "Caixa (cx)" },
  { value: "fr", label: "Frasco (fr)" },
  { value: "amp", label: "Ampola (amp)" },
  { value: "L", label: "Litro (L)" },
  { value: "ml", label: "Mililitro (ml)" },
  { value: "kg", label: "Quilograma (kg)" },
  { value: "g", label: "Grama (g)" },
  { value: "m", label: "Metro (m)" },
  { value: "rolo", label: "Rolo (rolo)" },
  { value: "pct", label: "Pacote (pct)" },
] as const;

const schema = z.object({
  sku: z.string().optional().or(z.literal("")),
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  category: z.string().optional().or(z.literal("")),
  subcategory: z.string().optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  unit: z.string().min(1, "Selecione uma unidade"),
  quantity: z.coerce.number().min(0, "Quantidade não pode ser negativa"),
  min_quantity: z.coerce.number().min(0, "Quantidade mínima não pode ser negativa"),
  ideal_quantity: z.coerce.number().min(0, "Quantidade ideal não pode ser negativa").optional().or(z.literal("")),
  location: z.string().optional().or(z.literal("")),
  lot_number: z.string().optional().or(z.literal("")),
  expiry_date: z.string().optional().or(z.literal("")),
  is_perishable: z.boolean().default(false),
  is_controlled: z.boolean().default(false),
  cost_per_unit: z.coerce.number().min(0, "Custo não pode ser negativo"),
  sale_price: z.coerce.number().min(0, "Preço não pode ser negativo").optional().or(z.literal("")),
  delivery_days: z.coerce.number().min(0).optional().or(z.literal("")),
  manufacturer: z.string().optional().or(z.literal("")),
  anvisa_registration: z.string().optional().or(z.literal("")),
  barcode: z.string().optional().or(z.literal("")),
  ncm: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: InventoryItem | null;
  onSubmit: (data: FormValues) => void;
  loading?: boolean;
}

const ProductFormDialog = ({ open, onOpenChange, product, onSubmit, loading }: Props) => {
  const isEditing = !!product;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      sku: "",
      name: "",
      category: "",
      subcategory: "",
      description: "",
      unit: "un",
      quantity: 0,
      min_quantity: 0,
      ideal_quantity: "",
      location: "",
      lot_number: "",
      expiry_date: "",
      is_perishable: false,
      is_controlled: false,
      cost_per_unit: 0,
      sale_price: "",
      delivery_days: "",
      manufacturer: "",
      anvisa_registration: "",
      barcode: "",
      ncm: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (product && open) {
      form.reset({
        sku: product.sku || "",
        name: product.name,
        category: product.category || "",
        subcategory: product.subcategory || "",
        description: product.description || "",
        unit: product.unit || "un",
        quantity: product.quantity,
        min_quantity: product.min_quantity,
        ideal_quantity: product.ideal_quantity ?? "",
        location: product.location || "",
        lot_number: product.lot_number || "",
        expiry_date: product.expiry_date || "",
        is_perishable: product.is_perishable,
        is_controlled: product.is_controlled,
        cost_per_unit: product.cost_per_unit ?? 0,
        sale_price: product.sale_price ?? "",
        delivery_days: product.delivery_days ?? "",
        manufacturer: product.manufacturer || "",
        anvisa_registration: product.anvisa_registration || "",
        barcode: product.barcode || "",
        ncm: product.ncm || "",
        notes: product.notes || "",
      });
    } else if (!product && open) {
      form.reset();
    }
  }, [product, open, form]);

  const costPerUnit = form.watch("cost_per_unit");
  const salePrice = form.watch("sale_price");

  const margin = useMemo(() => {
    const cost = Number(costPerUnit);
    const price = Number(salePrice);
    if (cost > 0 && price > 0) {
      return (((price - cost) / cost) * 100).toFixed(1);
    }
    return null;
  }, [costPerUnit, salePrice]);

  const handleFormSubmit = (values: FormValues) => {
    // Convert empty strings to null so PostgreSQL doesn't reject them on numeric/date columns
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(values)) {
      cleaned[key] = val === "" ? null : val;
    }
    onSubmit(cleaned as FormValues);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">
            {isEditing ? "Editar Produto" : "Cadastrar Novo Produto"}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
            <Tabs defaultValue="basicos">
              <TabsList className="w-full grid grid-cols-4">
                <TabsTrigger value="basicos">Dados Básicos</TabsTrigger>
                <TabsTrigger value="estoque">Controle de Estoque</TabsTrigger>
                <TabsTrigger value="valores">Valores e Fornecedor</TabsTrigger>
                <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
              </TabsList>

              {/* Tab 1 - Dados Básicos */}
              <TabsContent value="basicos" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="sku" render={({ field }) => (
                    <FormItem>
                      <FormLabel>SKU</FormLabel>
                      <FormControl><Input {...field} placeholder="MED-001" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do produto *</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Categoria</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {CATEGORY_OPTIONS.map((cat) => (
                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="subcategory" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subcategoria</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="description" render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Descrição</FormLabel>
                      <FormControl><Textarea {...field} rows={3} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              {/* Tab 2 - Controle de Estoque */}
              <TabsContent value="estoque" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="unit" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unidade *</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {UNIT_OPTIONS.map((u) => (
                            <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantidade atual *</FormLabel>
                      <FormControl><Input type="number" min={0} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="min_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantidade mínima *</FormLabel>
                      <FormControl><Input type="number" min={0} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="ideal_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantidade ideal</FormLabel>
                      <FormControl><Input type="number" min={0} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="location" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Localização</FormLabel>
                      <FormControl><Input {...field} placeholder="Armário A3" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="lot_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número do lote</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="expiry_date" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de validade</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <div className="flex gap-6 pt-2">
                  <FormField control={form.control} name="is_perishable" render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel className="!mt-0">Perecível</FormLabel>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="is_controlled" render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <FormLabel className="!mt-0">Controlado</FormLabel>
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              {/* Tab 3 - Valores e Fornecedor */}
              <TabsContent value="valores" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="cost_per_unit" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Custo unitário (R$) *</FormLabel>
                      <FormControl><Input type="number" min={0} step={0.01} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="sale_price" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preço de venda (R$)</FormLabel>
                      <FormControl><Input type="number" min={0} step={0.01} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                {margin !== null && (
                  <p className="text-sm text-muted-foreground">
                    Margem de lucro:{" "}
                    <span className={Number(margin) >= 0 ? "text-emerald-600 font-medium" : "text-red-600 font-medium"}>
                      {margin}%
                    </span>
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="delivery_days" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prazo de entrega (dias)</FormLabel>
                      <FormControl><Input type="number" min={0} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </TabsContent>

              {/* Tab 4 - Detalhes */}
              <TabsContent value="detalhes" className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="manufacturer" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fabricante</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="anvisa_registration" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Registro ANVISA</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="barcode" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Código de barras</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="ncm" render={({ field }) => (
                    <FormItem>
                      <FormLabel>NCM</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Observações</FormLabel>
                      <FormControl><Textarea {...field} rows={3} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Salvar Alterações" : "Salvar Produto"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default ProductFormDialog;
