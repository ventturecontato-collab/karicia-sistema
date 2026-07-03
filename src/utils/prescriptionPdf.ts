import jsPDF from "jspdf";

interface Medication {
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface PrescriptionPdfParams {
  clinic?: {
    name: string;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    cnpj?: string | null;
  } | null;
  professional?: {
    name: string;
    specialty?: string | null;
  } | null;
  patient: {
    name: string;
    cpf?: string | null;
    dob?: string | null;
  };
  medications: Medication[];
  generalNotes?: string | null;
}

const formatDateExtensive = (date: Date) => {
  const months = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  return `${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
};

export const generatePrescriptionPdf = (params: PrescriptionPdfParams) => {
  const { clinic, professional, patient, medications, generalNotes } = params;
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  let y = 15;

  // ─── Clinic Header ───
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(clinic?.name || "Clínica Médica", pw / 2, y, { align: "center" });
  y += 5;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const clinicInfo: string[] = [];
  if (clinic?.address) clinicInfo.push(clinic.address);
  if (clinic?.phone) clinicInfo.push(`Tel: ${clinic.phone}`);
  if (clinic?.email) clinicInfo.push(clinic.email);
  if (clinicInfo.length) {
    doc.text(clinicInfo.join(" | "), pw / 2, y, { align: "center" });
    y += 4;
  }
  if (clinic?.cnpj) {
    doc.text(`CNPJ: ${clinic.cnpj}`, pw / 2, y, { align: "center" });
    y += 4;
  }

  y += 2;
  doc.setDrawColor(180);
  doc.line(15, y, pw - 15, y);
  y += 6;

  // ─── Professional ───
  if (professional?.name) {
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(professional.name, 15, y);
    y += 5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    if (professional.specialty) {
      doc.text(`Especialidade: ${professional.specialty}`, 15, y);
      y += 5;
    }
  }

  doc.line(15, y, pw - 15, y);
  y += 8;

  // ─── Title ───
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("PRESCRIÇÃO MÉDICA", pw / 2, y, { align: "center" });
  y += 10;

  // ─── Patient ───
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Paciente: ", 15, y);
  doc.setFont("helvetica", "normal");
  doc.text(patient.name, 15 + doc.getTextWidth("Paciente: "), y);
  y += 5;
  if (patient.dob) {
    const dob = new Date(patient.dob);
    doc.text(`Data de Nascimento: ${dob.toLocaleDateString("pt-BR")}`, 15, y);
    y += 5;
  }
  if (patient.cpf) {
    doc.text(`CPF: ${patient.cpf}`, 15, y);
    y += 5;
  }
  const now = new Date();
  doc.text(`Data: ${formatDateExtensive(now)}`, 15, y);
  y += 8;

  doc.line(15, y, pw - 15, y);
  y += 8;

  // ─── Rp/ ───
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Rp/", 15, y);
  y += 8;

  doc.setFontSize(10);
  medications.forEach((med, i) => {
    if (!med.name) return;
    if (y > 255) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`${i + 1}. ${med.name} ${med.dosage || ""}`, 20, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text(`Uso: ${med.route}`, 25, y);
    y += 4;
    doc.text(`Posologia: ${med.frequency}`, 25, y);
    y += 4;
    doc.text(`Duração: ${med.duration}`, 25, y);
    y += 4;
    if (med.notes) {
      doc.text(`Obs: ${med.notes}`, 25, y);
      y += 4;
    }
    y += 4;
  });

  // ─── Orientações ───
  if (generalNotes) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.line(15, y, pw - 15, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.text("ORIENTAÇÕES:", 15, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(generalNotes, pw - 30);
    doc.text(lines, 15, y);
    y += lines.length * 5;
  }

  // ─── Signature line ───
  y = Math.max(y + 25, 235);
  if (y > 270) {
    doc.addPage();
    y = 100;
  }
  doc.line(pw / 2 - 40, y, pw / 2 + 40, y);
  y += 5;
  if (professional?.name) {
    doc.setFont("helvetica", "bold");
    doc.text(professional.name, pw / 2, y, { align: "center" });
    y += 4;
    doc.setFont("helvetica", "normal");
    if (professional.specialty) {
      doc.text(professional.specialty, pw / 2, y, { align: "center" });
      y += 4;
    }
  }

  // ─── Footer ───
  y += 8;
  doc.setFontSize(7);
  doc.setTextColor(120);
  doc.text(
    `Prescrição gerada em: ${now.toLocaleDateString("pt-BR")} às ${now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`,
    pw / 2, y, { align: "center" }
  );
  y += 4;
  doc.text("Este documento possui validade legal e foi gerado eletronicamente.", pw / 2, y, { align: "center" });
  doc.setTextColor(0);

  return doc;
};

export const downloadPrescriptionPdf = (params: PrescriptionPdfParams, patientName: string) => {
  const doc = generatePrescriptionPdf(params);
  doc.save(`prescricao_${patientName.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`);
};
