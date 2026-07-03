import type { LeadRow } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";

const PRIORITY_LABELS: Record<string, string> = {
  alta: "Alta",
  media: "Media",
  baixa: "Baixa",
};

const SOURCE_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  telefone: "Telefone",
  presencial: "Presencial",
  site: "Site",
  redes_sociais: "Redes Sociais",
  indicacao: "Indicacao",
  outro: "Outro",
};

const STATUS_LABELS: Record<string, string> = {
  novo: "Novo",
  em_atendimento: "Em Atendimento",
  convertido: "Convertido",
  perdido: "Perdido",
};

// Sanitize a cell value for CSV output (semicolon-separated)
function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/;/g, ",")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

function formatDateBR(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("pt-BR");
  } catch {
    return "";
  }
}

function formatDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatCurrencyBR(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(Number(value))) return "";
  return `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
}

export function exportLeadsCsv(leads: LeadRow[], filename?: string): void {
  const header = [
    "Nome",
    "Telefone",
    "Email",
    "Stage",
    "Origem",
    "Prioridade",
    "Valor Estimado",
    "Probabilidade",
    "Status",
    "Nao Lidas",
    "Ultima Interacao",
    "Criado em",
    "Notas",
    "Motivo Perda",
  ].join(";");

  const rows = leads.map((lead) => {
    const cols = [
      cell(lead.name),
      cell(lead.phone ? formatPhoneDisplay(lead.phone) : ""),
      cell(lead.email),
      cell(lead.stage),
      cell(lead.source ? SOURCE_LABELS[lead.source] || lead.source : ""),
      cell(lead.priority ? PRIORITY_LABELS[lead.priority] || lead.priority : ""),
      cell(formatCurrencyBR(lead.estimated_value)),
      cell(lead.conversion_probability != null ? `${lead.conversion_probability}%` : ""),
      cell(lead.status ? STATUS_LABELS[lead.status] || lead.status : ""),
      cell(lead.unread_messages ?? 0),
      cell(formatDateTimeBR(lead.last_interaction_at)),
      cell(formatDateBR(lead.created_at)),
      cell(lead.notes),
      cell(lead.loss_reason),
    ];
    return cols.join(";");
  });

  const content = "\uFEFF" + [header, ...rows].join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
