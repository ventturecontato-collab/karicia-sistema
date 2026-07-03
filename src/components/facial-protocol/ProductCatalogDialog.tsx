import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Package } from "lucide-react";
import { PRODUCT_TYPES } from "@/types/aesthetic";
import type { AestheticProduct, ProductType } from "@/types/aesthetic";
import { useCreateProduct, useDeleteProduct, useSeedDefaultProducts } from "@/hooks/useAestheticProducts";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: AestheticProduct[];
}

export default function ProductCatalogDialog({ open, onOpenChange, products }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [type, setType] = useState<ProductType>("toxina");
  const [defaultDosage, setDefaultDosage] = useState<number>(4);

  const createProduct = useCreateProduct();
  const deleteProduct = useDeleteProduct();
  const seedDefaults = useSeedDefaultProducts();

  const handleAdd = () => {
    if (!name.trim()) return;
    createProduct.mutate(
      {
        name: name.trim(),
        brand: brand.trim() || undefined,
        type,
        default_unit: PRODUCT_TYPES[type].unit,
        default_dosage: defaultDosage,
      },
      {
        onSuccess: () => {
          setName("");
          setBrand("");
          setShowAdd(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Catalogo de Produtos
          </DialogTitle>
        </DialogHeader>

        {/* Seed defaults button */}
        {products.length === 0 && (
          <div className="text-center py-4 space-y-2">
            <p className="text-sm text-muted-foreground">Nenhum produto cadastrado.</p>
            <Button variant="outline" onClick={() => seedDefaults.mutate()} disabled={seedDefaults.isPending}>
              Carregar produtos padrao
            </Button>
          </div>
        )}

        {/* Product list */}
        <div className="space-y-1">
          {products.map((product) => {
            const config = PRODUCT_TYPES[product.type as ProductType];
            return (
              <div key={product.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50 group">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: config?.color || "#6B7280" }} />
                  <span className="text-sm truncate">{product.name}</span>
                  {product.brand && (
                    <Badge variant="outline" className="text-[10px] h-4 shrink-0">{product.brand}</Badge>
                  )}
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {product.default_dosage}{product.default_unit}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive"
                  onClick={() => deleteProduct.mutate(product.id)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            );
          })}
        </div>

        {/* Add form */}
        {showAdd ? (
          <div className="space-y-3 border rounded-lg p-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Nome</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 text-sm" placeholder="Ex: Botox (Allergan)" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Marca</Label>
                <Input value={brand} onChange={(e) => setBrand(e.target.value)} className="h-8 text-sm" placeholder="Allergan" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tipo</Label>
                <Select value={type} onValueChange={(v) => { setType(v as ProductType); setDefaultDosage(v === "toxina" ? 4 : 0.1); }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(PRODUCT_TYPES).map(([key, config]) => (
                      <SelectItem key={key} value={key}>{config.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Dosagem padrao</Label>
                <div className="flex items-center gap-1">
                  <Input type="number" value={defaultDosage} onChange={(e) => setDefaultDosage(parseFloat(e.target.value) || 0)} className="h-8 text-sm" min={0} />
                  <span className="text-xs text-muted-foreground">{PRODUCT_TYPES[type].unit}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAdd} disabled={!name.trim() || createProduct.isPending}>
                Adicionar
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="gap-1 w-full" onClick={() => setShowAdd(true)}>
            <Plus className="h-3.5 w-3.5" />
            Adicionar produto
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
