import * as XLSX from "xlsx";
import type { FinancialTransaction } from "@/types/clinic";
import type { FinancialMetrics } from "@/hooks/useFinancial";

interface ExportExcelParams {
  transactions: FinancialTransaction[];
  metrics: FinancialMetrics;
  categoryBreakdown: { receitas: { name: string; value: number }[]; despesas: { name: string; value: number }[] };
  dateFrom: string;
  dateTo: string;
}

const PAYMENT_LABELS: Record<string, string> = {
  dinheiro: "Dinheiro",
  cartao_debito: "Débito",
  cartao_credito: "Crédito",
  pix: "PIX",
  plano_saude: "Plano de Saúde",
  transferencia: "Transferência",
  boleto: "Boleto",
  outros: "Outros",
};

const STATUS_LABELS: Record<string, string> = {
  pago: "Pago",
  pendente: "Pendente",
  vencido: "Vencido",
  cancelado: "Cancelado",
};

export function exportFinancialExcel({
  transactions,
  metrics,
  categoryBreakdown,
  dateFrom,
  dateTo,
}: ExportExcelParams) {
  const wb = XLSX.utils.book_new();

  // --- Aba Resumo ---
  const resumoData = [
    ["Relatório Financeiro"],
    [`Período: ${new Date(dateFrom + "T12:00:00").toLocaleDateString("pt-BR")} a ${new Date(dateTo + "T12:00:00").toLocaleDateString("pt-BR")}`],
    [],
    ["Métrica", "Valor"],
    ["Faturamento", metrics.totalRevenue],
    ["Total Entradas", metrics.totalEntries],
    ["Total Saídas", metrics.totalExits],
    ["Ticket Médio", metrics.ticketMedio],
    ["Qtd. Entradas", metrics.entryCount],
    ["Qtd. Saídas", metrics.exitCount],
    ["Total Lançamentos", transactions.length],
  ];
  const wsResumo = XLSX.utils.aoa_to_sheet(resumoData);
  wsResumo["!cols"] = [{ wch: 20 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo");

  // --- Aba Lançamentos ---
  const header = ["Data", "Descrição", "Categoria", "Tipo", "Método de Pagamento", "Valor", "Status"];
  const rows = transactions.map((tx) => [
    new Date(tx.date + "T12:00:00").toLocaleDateString("pt-BR"),
    tx.description || "",
    tx.category || "",
    tx.type === "receita" ? "Entrada" : "Saída",
    tx.payment_method ? PAYMENT_LABELS[tx.payment_method] || tx.payment_method : "",
    Number(tx.amount),
    STATUS_LABELS[tx.status] || tx.status,
  ]);

  const totalEntries = transactions.filter((t) => t.type === "receita").reduce((s, t) => s + Number(t.amount), 0);
  const totalExits = transactions.filter((t) => t.type === "despesa").reduce((s, t) => s + Number(t.amount), 0);
  rows.push(["", "", "", "", "Total Entradas", totalEntries, ""]);
  rows.push(["", "", "", "", "Total Saídas", totalExits, ""]);

  const wsLanc = XLSX.utils.aoa_to_sheet([header, ...rows]);
  wsLanc["!cols"] = [
    { wch: 12 }, { wch: 35 }, { wch: 18 }, { wch: 10 }, { wch: 20 }, { wch: 15 }, { wch: 12 },
  ];
  wsLanc["!autofilter"] = { ref: `A1:G${rows.length + 1}` };
  XLSX.utils.book_append_sheet(wb, wsLanc, "Lançamentos");

  // --- Aba Por Categoria ---
  const catData: (string | number)[][] = [
    ["Categoria", "Total"],
    [],
    ["RECEITAS"],
  ];
  categoryBreakdown.receitas
    .sort((a, b) => b.value - a.value)
    .forEach((c) => catData.push([c.name, c.value]));
  catData.push(["Subtotal Receitas", categoryBreakdown.receitas.reduce((s, c) => s + c.value, 0)]);
  catData.push([]);
  catData.push(["DESPESAS"]);
  categoryBreakdown.despesas
    .sort((a, b) => b.value - a.value)
    .forEach((c) => catData.push([c.name, c.value]));
  catData.push(["Subtotal Despesas", categoryBreakdown.despesas.reduce((s, c) => s + c.value, 0)]);

  const wsCat = XLSX.utils.aoa_to_sheet(catData);
  wsCat["!cols"] = [{ wch: 25 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCat, "Por Categoria");

  const fileName = `relatorio-financeiro-${dateFrom}-a-${dateTo}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
