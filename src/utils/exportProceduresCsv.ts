import type { DentalProcedureCatalog } from "@/types/dental";
import { formatCurrency } from "@/utils/formatters";

function escapeCsvCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Exporta os procedimentos em CSV (`;` + BOM UTF-8). */
export function exportProceduresCsv(
  rows: DentalProcedureCatalog[],
  filename = "procedimentos.csv",
): void {
  const headers = ["Nome", "Categoria", "Duração (min)", "Preço", "Status"];
  const lines = rows.map((p) => [
    escapeCsvCell(p.name ?? ""),
    escapeCsvCell(p.category ?? ""),
    p.duration_minutes != null ? String(p.duration_minutes) : "",
    p.default_price != null ? formatCurrency(p.default_price) : "",
    p.is_active === false ? "Inativo" : "Ativo",
  ]);
  const csv = [headers, ...lines].map((r) => r.join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
