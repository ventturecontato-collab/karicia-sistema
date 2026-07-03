import { format } from "date-fns";
import type { ClinicConsent } from "@/hooks/useClinicConsents";

function escapeCsvCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Exporta os consentimentos da clínica em CSV (`;` + BOM UTF-8). */
export function exportConsentsCsv(rows: ClinicConsent[], filename = "documentos.csv"): void {
  const headers = ["Paciente", "CPF", "Documento", "Profissional", "Assinado em", "Status", "Testemunha"];
  const lines = rows.map((c) => [
    escapeCsvCell(c.patient_name ?? "—"),
    escapeCsvCell(c.patient_cpf ?? ""),
    escapeCsvCell(c.template_title ?? "Termo de consentimento"),
    escapeCsvCell(c.professional_name ?? "—"),
    c.signed_at ? format(new Date(c.signed_at), "dd/MM/yyyy HH:mm") : "—",
    c.status === "revogado" ? "Revogado" : "Assinado",
    escapeCsvCell(c.witness_name ?? ""),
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
