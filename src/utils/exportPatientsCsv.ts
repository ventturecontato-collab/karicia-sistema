import type { PatientRow } from "@/hooks/usePatients";

function escapeCsvCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function dateCell(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR", { dateStyle: "short" });
}

/** Exporta a lista de pacientes em CSV (`;` + BOM UTF-8), mesmo padrão de exportLeadsCsv. */
export function exportPatientsCsv(patients: PatientRow[], filename = "pacientes.csv"): void {
  const headers = [
    "Nome",
    "CPF",
    "Telefone",
    "Email",
    "Sexo",
    "Nascimento",
    "Cidade",
    "UF",
    "Plano de saúde",
    "Status",
    "Cadastrado em",
  ];
  const rows = patients.map((p) => [
    escapeCsvCell(p.full_name ?? ""),
    escapeCsvCell(p.cpf ?? ""),
    escapeCsvCell(p.phone ?? ""),
    escapeCsvCell(p.email ?? ""),
    escapeCsvCell(p.gender ?? ""),
    dateCell(p.date_of_birth),
    escapeCsvCell(p.city ?? ""),
    escapeCsvCell(p.state ?? ""),
    escapeCsvCell(p.insurance_name ?? ""),
    p.status === "ativo" ? "Ativo" : "Inativo",
    dateCell(p.created_at),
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
