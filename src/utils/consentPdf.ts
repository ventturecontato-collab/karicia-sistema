import jsPDF from "jspdf";

export interface ConsentPdfParams {
  clinic?: {
    name: string;
    address?: string | null;
    phone?: string | null;
    cnpj?: string | null;
  } | null;
  professional?: {
    name: string;
    specialty?: string | null;
  } | null;
  patient: {
    name: string;
    cpf?: string | null;
  };
  title: string;
  contentText: string; // plain text version of HTML content
  signatureDataUrl: string;
  signedAt: Date;
  witnessName?: string;
}

// Strip HTML tags for PDF rendering
function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
}

const formatDateExtensive = (date: Date) => {
  const months = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  return `${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
};

export function generateConsentPdf(params: ConsentPdfParams): string {
  const { clinic, professional, patient, title, contentText, signatureDataUrl, signedAt, witnessName } = params;
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  const margin = 15;
  const maxW = pw - margin * 2;
  let y = 15;

  // ─── Clinic Header ───
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(clinic?.name || "Clinica", pw / 2, y, { align: "center" });
  y += 5;

  if (clinic?.address || clinic?.phone || clinic?.cnpj) {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const info: string[] = [];
    if (clinic.address) info.push(clinic.address);
    if (clinic.phone) info.push(`Tel: ${clinic.phone}`);
    if (clinic.cnpj) info.push(`CNPJ: ${clinic.cnpj}`);
    doc.text(info.join(" | "), pw / 2, y, { align: "center" });
    y += 4;
  }

  // Separator
  y += 3;
  doc.setDrawColor(200);
  doc.line(margin, y, pw - margin, y);
  y += 8;

  // ─── Title ───
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  const titleLines = doc.splitTextToSize(title, maxW);
  doc.text(titleLines, pw / 2, y, { align: "center" });
  y += titleLines.length * 6 + 5;

  // ─── Content ───
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  const plainText = stripHtml(contentText);
  const contentLines = doc.splitTextToSize(plainText, maxW);

  for (const line of contentLines) {
    if (y > 240) {
      doc.addPage();
      y = 15;
    }
    doc.text(line, margin, y);
    y += 5;
  }

  y += 10;

  // ─── Signature section ───
  if (y > 220) {
    doc.addPage();
    y = 15;
  }

  doc.setDrawColor(200);
  doc.line(margin, y, pw - margin, y);
  y += 8;

  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("ASSINATURA DO PACIENTE", margin, y);
  y += 6;

  // Signature image
  try {
    doc.addImage(signatureDataUrl, "PNG", margin, y, 60, 25);
  } catch {
    doc.setFont("helvetica", "italic");
    doc.text("[Assinatura digital]", margin, y + 12);
  }
  y += 30;

  // Signature line
  doc.line(margin, y, margin + 80, y);
  y += 4;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(patient.name, margin, y);
  y += 4;
  if (patient.cpf) {
    doc.text(`CPF: ${patient.cpf}`, margin, y);
    y += 4;
  }

  // Date and time
  doc.text(`Data: ${formatDateExtensive(signedAt)} as ${signedAt.toLocaleTimeString("pt-BR")}`, margin, y);
  y += 4;

  // Witness
  if (witnessName) {
    y += 6;
    doc.text(`Testemunha: ${witnessName}`, margin, y);
    y += 4;
  }

  // Professional
  if (professional) {
    y += 6;
    doc.line(pw - margin - 80, y, pw - margin, y);
    y += 4;
    doc.text(professional.name, pw - margin - 80, y);
    if (professional.specialty) {
      y += 4;
      doc.text(professional.specialty, pw - margin - 80, y);
    }
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(150);
    doc.text(
      `Documento gerado digitalmente em ${signedAt.toLocaleString("pt-BR")} | Página ${i} de ${pageCount}`,
      pw / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
    doc.setTextColor(0);
  }

  return doc.output("datauristring");
}

export function downloadConsentPdf(params: ConsentPdfParams, filename?: string): void {
  const dataUri = generateConsentPdf(params);
  const link = document.createElement("a");
  link.href = dataUri;
  link.download = filename || `consentimento-${Date.now()}.pdf`;
  link.click();
}
