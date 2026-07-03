import { format, parseISO } from "date-fns";
import {
  CONSULTATION_STATUS_CONFIG,
  type ConsultationWithDetails,
} from "@/hooks/useConsultations";

const PAYMENT_LABEL: Record<string, string> = {
  pago: "Pago",
  pendente: "Pendente",
  plano_saude: "Plano de saúde",
  a_receber: "A receber",
};

/** Exporta atendimentos/consultas em CSV ; + BOM UTF-8 (abre no Excel BR). */
export const exportConsultationsCsv = (
  rows: ConsultationWithDetails[],
  filename = "atendimentos.csv",
) => {
  const header = ["Data", "Hora", "Paciente", "CPF", "Profissional", "Status", "Valor", "Pagamento"];

  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines = rows.map((c) => {
    const appt = c.appointment?.date ? parseISO(c.appointment.date) : null;
    const statusLabel = CONSULTATION_STATUS_CONFIG[c.status]?.label ?? c.status ?? "—";
    const valor = c.value != null ? c.value.toFixed(2).replace(".", ",") : "";
    return [
      escape(appt ? format(appt, "dd/MM/yyyy") : "—"),
      escape(appt ? format(appt, "HH:mm") : "—"),
      escape(c.patient?.full_name ?? "—"),
      escape(c.patient?.cpf ?? ""),
      escape(c.professional?.name ?? "—"),
      escape(statusLabel),
      escape(valor),
      escape(PAYMENT_LABEL[c.payment_status] ?? c.payment_status ?? "—"),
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
