import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Package, MoreHorizontal, ArrowDownToLine, ArrowUpFromLine, Pencil, Trash2, MapPin } from "lucide-react";
import type { InventoryItem } from "@/types/clinic";

interface Props {
  item: InventoryItem;
  onEntry?: (item: InventoryItem) => void;
  onExit?: (item: InventoryItem) => void;
  onEdit?: (item: InventoryItem) => void;
  onDelete?: (item: InventoryItem) => void;
}

function getStockStatus(item: InventoryItem) {
  const now = new Date();
  const expiry = item.expiry_date ? new Date(item.expiry_date) : null;

  if (expiry && expiry < now) return { label: "Vencido", color: "bg-red-800 text-white" };
  if (expiry) {
    const diff = (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (diff <= 30) return { label: "Vencendo", color: "bg-orange-500 text-white" };
  }
  if (item.quantity === 0) return { label: "Zerado", color: "bg-red-600 text-white" };
  if (item.quantity < item.min_quantity) return { label: "Baixo", color: "bg-yellow-500 text-white" };
  return { label: "Em Estoque", color: "bg-emerald-500 text-white" };
}

function getProgressColor(percent: number) {
  if (percent >= 75) return "bg-emerald-500";
  if (percent >= 50) return "bg-yellow-500";
  if (percent >= 25) return "bg-orange-500";
  return "bg-red-500";
}

const ProductCard = ({ item, onEntry, onExit, onEdit, onDelete }: Props) => {
  const status = getStockStatus(item);
  const target = item.ideal_quantity || item.min_quantity || 1;
  const percent = Math.min(100, Math.round((item.quantity / target) * 100));
  const totalValue = (item.cost_per_unit || 0) * item.quantity;

  const expiryLabel = item.expiry_date
    ? (() => {
        const d = new Date(item.expiry_date);
        const diff = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        const formatted = d.toLocaleDateString("pt-BR");
        if (diff < 0) return `Vencido em ${formatted}`;
        if (diff <= 30) return `Vence em ${diff} dias`;
        if (diff <= 180) return `Val: ${formatted} (${Math.round(diff / 30)} meses)`;
        return `Val: ${formatted}`;
      })()
    : null;

  return (
    <Card className="group relative overflow-hidden">
      <CardContent className="p-4 space-y-3">
        {/* Header: icon + status */}
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} className="h-12 w-12 rounded-lg object-cover" />
            ) : (
              <Package className="h-6 w-6 text-muted-foreground" />
            )}
          </div>
          <Badge className={`text-[10px] ${status.color}`}>{status.label}</Badge>
        </div>

        {/* Info */}
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate">{item.name}</p>
          {item.sku && <p className="truncate text-xs text-muted-foreground">Código: {item.sku}</p>}
          <div className="flex min-w-0 items-center gap-2 mt-1 text-xs text-muted-foreground">
            {item.category && <span className="truncate">{item.category}</span>}
            {item.location && (
              <span className="flex min-w-0 items-center gap-0.5">
                <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{item.location}</span>
              </span>
            )}
          </div>
        </div>

        {/* Stock bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span>Estoque: <strong>{item.quantity}</strong> {item.unit || "un"}</span>
            <span className="text-muted-foreground">Mín: {item.min_quantity}</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getProgressColor(percent)}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* Values */}
        <div className="flex justify-between text-xs">
          <span>Unit: R$ {(item.cost_per_unit || 0).toFixed(2)}</span>
          <span className="font-medium">Total: R$ {totalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
        </div>

        {/* Expiry */}
        {expiryLabel && (
          <p className={`truncate text-xs ${item.expiry_date && new Date(item.expiry_date) < new Date() ? "text-red-500 font-medium" : new Date(item.expiry_date!).getTime() - Date.now() < 30 * 86400000 ? "text-orange-500" : "text-muted-foreground"}`}>
            {expiryLabel}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1 pt-1 border-t">
          <Button variant="ghost" size="sm" className="h-7 text-xs flex-1" onClick={() => onEntry?.(item)}>
            <ArrowDownToLine className="h-3 w-3 mr-1" /> Entrada
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs flex-1" onClick={() => onExit?.(item)}>
            <ArrowUpFromLine className="h-3 w-3 mr-1" /> Saída
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit?.(item)}>
                <Pencil className="h-3.5 w-3.5 mr-2" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onClick={() => onDelete?.(item)}>
                <Trash2 className="h-3.5 w-3.5 mr-2" /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardContent>
    </Card>
  );
};

export default memo(ProductCard);
