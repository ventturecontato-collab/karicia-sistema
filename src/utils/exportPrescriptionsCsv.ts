import { format } from "date-fns";
import type { ClinicPrescription } from "@/hooks/useClinicPrescriptions";

const STATUS_LABEL: Record<string, string> = {
  gerada: "Gerada",
  finalizada: "Finalizada",
  rascunho: "Rascunho",
};

/** Exporta prescrições (cross-paciente) em CSV ; + BOM UTF-8 (abre no Excel BR). */
export const exportPrescriptionsCsv = (
  rows: ClinicPrescription[],
  filename = "prescricoes.csv",
) => {
  const header = ["Paciente", "Profissional", "Data", "Nº medicamentos", "Medicamentos", "Status"];

  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines = rows.map((r) => {
    const meds = (r.medications ?? [])
      .map((m) => [m.name, m.dosage].filter(Boolean).join(" "))
      .filter(Boolean)
      .join(" | ");
    return [
      escape(r.patient?.full_name ?? "—"),
      escape(r.professional?.name ?? "—"),
      escape(r.created_at ? format(new Date(r.created_at), "dd/MM/yyyy") : "—"),
      String(r.medications?.length ?? 0),
      escape(meds),
      escape(STATUS_LABEL[r.status] ?? r.status ?? "—"),
    ].join(";");
  });

  const csv = "﻿" + [header.join(";"), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
