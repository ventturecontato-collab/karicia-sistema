import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./formatters";
import type { FinancialTransaction } from "@/types/clinic";
import type { FinancialMetrics } from "@/hooks/useFinancial";

interface ExportPdfParams {
  transactions: FinancialTransaction[];
  metrics: FinancialMetrics;
  clinicName: string;
  periodLabel: string;
  dateFrom: string;
  dateTo: string;
}

const PAYMENT_LABELS: Record<string, string> = {
  dinheiro: "Dinheiro",
  cartao_debito: "Débito",
  cartao_credito: "Crédito",
  pix: "PIX",
  plano_saude: "Plano",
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

export function exportFinancialPdf({
  transactions,
  metrics,
  clinicName,
  periodLabel,
  dateFrom,
  dateTo,
}: ExportPdfParams) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Relatório Financeiro", pageWidth / 2, 18, { align: "center" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text(clinicName, pageWidth / 2, 25, { align: "center" });

  const fromFormatted = new Date(dateFrom + "T12:00:00").toLocaleDateString("pt-BR");
  const toFormatted = new Date(dateTo + "T12:00:00").toLocaleDateString("pt-BR");
  doc.text(`Período: ${fromFormatted} a ${toFormatted}`, pageWidth / 2, 31, { align: "center" });

  // Metrics boxes
  doc.setTextColor(0);
  const boxY = 38;
  const boxW = 60;
  const boxH = 18;
  const gap = 8;
  const startX = (pageWidth - (boxW * 4 + gap * 3)) / 2;

  const metricItems = [
    { label: "Faturamento", value: formatCurrency(metrics.totalRevenue) },
    { label: "Entradas", value: formatCurrency(metrics.totalEntries) },
    { label: "Saídas", value: formatCurrency(metrics.totalExits) },
    { label: "Ticket Médio", value: formatCurrency(metrics.ticketMedio) },
  ];

  metricItems.forEach((item, i) => {
    const x = startX + i * (boxW + gap);
    doc.setFillColor(240, 244, 248);
    doc.roundedRect(x, boxY, boxW, boxH, 2, 2, "F");
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(item.label, x + boxW / 2, boxY + 6, { align: "center" });
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text(item.value, x + boxW / 2, boxY + 14, { align: "center" });
  });

  // Table
  const tableData = transactions.map((tx) => [
    new Date(tx.date + "T12:00:00").toLocaleDateString("pt-BR"),
    (tx.description || "—").substring(0, 40),
    tx.category || "—",
    tx.type === "receita" ? "Entrada" : "Saída",
    tx.payment_method ? PAYMENT_LABELS[tx.payment_method] || tx.payment_method : "—",
    `${tx.type === "receita" ? "+" : "-"}${formatCurrency(Number(tx.amount))}`,
    STATUS_LABELS[tx.status] || tx.status,
  ]);

  const totalEntries = transactions
    .filter((t) => t.type === "receita")
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalExits = transactions
    .filter((t) => t.type === "despesa")
    .reduce((s, t) => s + Number(t.amount), 0);

  tableData.push([
    "",
    "",
    "",
    "",
    "TOTAIS",
    `+${formatCurrency(totalEntries)}`,
    "",
  ]);
  tableData.push([
    "",
    "",
    "",
    "",
    "",
    `-${formatCurrency(totalExits)}`,
    "",
  ]);

  autoTable(doc, {
    startY: boxY + boxH + 6,
    head: [["Data", "Descrição", "Categoria", "Tipo", "Pagamento", "Valor", "Status"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontSize: 8, fontStyle: "bold" },
    bodyStyles: { fontSize: 7.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 55 },
      5: { halign: "right", cellWidth: 30 },
    },
    margin: { left: 14, right: 14 },
    didParseCell: (data) => {
      // Bold totals row
      if (data.row.index >= tableData.length - 2 && data.section === "body") {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pageH = doc.internal.pageSize.getHeight();
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(150);
    const now = new Date().toLocaleString("pt-BR");
    doc.text(`Relatório gerado em ${now} pelo sistema`, 14, pageH - 8);
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageH - 8, { align: "right" });
  }

  const fileName = `relatorio-financeiro-${dateFrom}-a-${dateTo}.pdf`;
  doc.save(fileName);
}
