import { format } from "date-fns";
import type { Quote } from "@/hooks/useQuotes";
import { QUOTE_STATUS_META } from "@/hooks/useQuotes";

function escapeCsvCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function brl(v: number): string {
  return (v ?? 0).toFixed(2).replace(".", ",");
}

/** Exporta os orçamentos em CSV (`;` + BOM UTF-8). */
export function exportQuotesCsv(rows: Quote[], filename = "orcamentos.csv"): void {
  const headers = ["Cliente", "Título", "Itens", "Subtotal", "Total", "Validade", "Status", "Criado em"];
  const lines = rows.map((q) => [
    escapeCsvCell(q.patient_name || q.lead_name || "—"),
    escapeCsvCell(q.title ?? ""),
    String(q.item_count ?? 0),
    brl(q.subtotal),
    brl(q.total),
    q.valid_until ? format(new Date(q.valid_until), "dd/MM/yyyy") : "",
    QUOTE_STATUS_META[q.status]?.label ?? q.status,
    q.created_at ? format(new Date(q.created_at), "dd/MM/yyyy") : "",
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
