import type { InventoryItem } from "@/types/clinic";
import { getStockStatus, STOCK_STATUS_META } from "@/lib/stockStatus";

function escapeCsvCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function dateCell(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR", { dateStyle: "short" });
}

function num(value: number | null | undefined): string {
  if (value == null) return "";
  return value.toFixed(2).replace(".", ",");
}

/** Exporta o estoque em CSV (`;` + BOM UTF-8), mesmo padrão de exportPatientsCsv. */
export function exportInventoryCsv(items: InventoryItem[], filename = "estoque.csv"): void {
  const headers = [
    "Nome",
    "Código",
    "Categoria",
    "Marca",
    "Local",
    "Quantidade",
    "Unidade",
    "Mínimo",
    "Ideal",
    "Custo unitário",
    "Valor total",
    "Validade",
    "Lote",
    "Status",
  ];
  const rows = items.map((i) => [
    escapeCsvCell(i.name ?? ""),
    escapeCsvCell(i.sku ?? ""),
    escapeCsvCell(i.category ?? ""),
    escapeCsvCell(i.manufacturer ?? ""),
    escapeCsvCell(i.location ?? ""),
    String(i.quantity ?? 0),
    escapeCsvCell(i.unit ?? ""),
    String(i.min_quantity ?? 0),
    i.ideal_quantity != null ? String(i.ideal_quantity) : "",
    num(i.cost_per_unit),
    num((i.cost_per_unit ?? 0) * (i.quantity ?? 0)),
    dateCell(i.expiry_date),
    escapeCsvCell(i.lot_number ?? ""),
    STOCK_STATUS_META[getStockStatus(i)].label,
  ]);
  const csv = [headers, ...rows].map((r) => r.join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
