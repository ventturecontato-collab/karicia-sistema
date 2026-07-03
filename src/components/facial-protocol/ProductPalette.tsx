import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Settings } from "lucide-react";
import { PRODUCT_TYPES } from "@/types/aesthetic";
import type { AestheticProduct, ProductType } from "@/types/aesthetic";

interface Props {
  products: AestheticProduct[];
  selectedProductId: string | null;
  dosage: number;
  onProductSelect: (product: AestheticProduct) => void;
  onDosageChange: (dosage: number) => void;
  onManageProducts: () => void;
}

export default function ProductPalette({
  products,
  selectedProductId,
  dosage,
  onProductSelect,
  onDosageChange,
  onManageProducts,
}: Props) {
  // Group products by type
  const grouped = products.reduce<Record<string, AestheticProduct[]>>((acc, p) => {
    (acc[p.type] ||= []).push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Produtos</h4>
        <Button variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={onManageProducts}>
          <Settings className="h-3 w-3" />
          Gerenciar
        </Button>
      </div>

      {products.length === 0 && (
        <p className="text-xs text-muted-foreground py-2">Nenhum produto cadastrado.</p>
      )}

      {Object.entries(grouped).map(([type, typeProducts]) => {
        const config = PRODUCT_TYPES[type as ProductType];
        if (!config) return null;

        return (
          <div key={type} className="space-y-1">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: config.color }} />
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                {config.label}
              </span>
            </div>
            {typeProducts.map((product) => {
              const isSelected = product.id === selectedProductId;
              return (
                <button
                  key={product.id}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors ${
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted/50"
                  }`}
                  onClick={() => {
                    onProductSelect(product);
                    if (product.default_dosage) onDosageChange(product.default_dosage);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate">{product.name}</span>
                    {product.brand && (
                      <Badge variant="outline" className="text-[9px] h-4 ml-1 shrink-0">
                        {product.brand}
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        );
      })}

      {/* Quick dosage input */}
      {selectedProductId && (
        <div className="pt-2 border-t space-y-1.5">
          <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
            Dosagem por ponto
          </label>
          <div className="flex items-center gap-1">
            <Input
              type="number"
              value={dosage}
              onChange={(e) => onDosageChange(parseFloat(e.target.value) || 0)}
              className="h-7 text-xs w-20"
              min={0}
              step={products.find((p) => p.id === selectedProductId)?.type === "toxina" ? 1 : 0.05}
            />
            <span className="text-xs text-muted-foreground">
              {products.find((p) => p.id === selectedProductId)?.default_unit || "U"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
