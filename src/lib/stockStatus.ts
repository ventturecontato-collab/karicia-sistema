import type { StatusTone } from "@/components/shared/types";

export type StockStatus = "expired" | "expiring" | "zero" | "low" | "in_stock";

interface StockItemLike {
  quantity: number;
  min_quantity: number;
  expiry_date: string | null;
}

/** Nível do item de estoque (mesma regra usada na listagem e no CSV). */
export function getStockStatus(item: StockItemLike): StockStatus {
  const now = new Date();
  const expiry = item.expiry_date ? new Date(item.expiry_date) : null;
  if (expiry && expiry < now) return "expired";
  if (expiry && (expiry.getTime() - now.getTime()) / 86_400_000 <= 30) return "expiring";
  if (item.quantity === 0) return "zero";
  if (item.quantity < item.min_quantity) return "low";
  return "in_stock";
}

/** Rótulo + tom (StatusBadge) por nível. */
export const STOCK_STATUS_META: Record<StockStatus, { label: string; tone: StatusTone }> = {
  in_stock: { label: "Em estoque", tone: "success" },
  low: { label: "Estoque baixo", tone: "warning" },
  zero: { label: "Zerado", tone: "danger" },
  expiring: { label: "Vencendo", tone: "warning" },
  expired: { label: "Vencido", tone: "danger" },
};

/** Cor (hex) do acento da linha por nível — vermelho crítico, âmbar atenção. */
export function stockRowAccent(status: StockStatus): string | undefined {
  if (status === "expired" || status === "zero") return "#ef4444";
  if (status === "expiring" || status === "low") return "#f59e0b";
  return undefined;
}
