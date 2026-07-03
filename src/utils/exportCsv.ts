import type { FinancialTransaction } from "@/types/clinic";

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

export function exportFinancialCsv(transactions: FinancialTransaction[], dateFrom: string, dateTo: string) {
  const header = "Data;Descricao;Categoria;Tipo;Metodo de Pagamento;Valor;Status";
  const rows = transactions.map((tx) => {
    const date = new Date(tx.date + "T12:00:00").toLocaleDateString("pt-BR");
    const desc = (tx.description || "").replace(/;/g, ",");
    const cat = (tx.category || "").replace(/;/g, ",");
    const tipo = tx.type === "receita" ? "Entrada" : "Saída";
    const method = tx.payment_method ? PAYMENT_LABELS[tx.payment_method] || tx.payment_method : "";
    const valor = Number(tx.amount).toFixed(2);
    const status = STATUS_LABELS[tx.status] || tx.status;
    return `${date};${desc};${cat};${tipo};${method};${valor};${status}`;
  });

  const content = "\uFEFF" + [header, ...rows].join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lancamentos-${dateFrom}-a-${dateTo}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
