import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Download, X } from "lucide-react";
import { generatePrescriptionPdf, type PrescriptionPdfParams } from "@/utils/prescriptionPdf";

interface PrescriptionPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  params: PrescriptionPdfParams | null;
  patientName?: string;
}

const formatDateExtensive = (date: Date) => {
  const months = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  return `${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
};

const PrescriptionPreviewDialog = ({ open, onOpenChange, params, patientName }: PrescriptionPreviewDialogProps) => {
  const handleDownload = () => {
    if (!params) return;
    const doc = generatePrescriptionPdf(params);
    const name = patientName?.replace(/\s+/g, "_") || "paciente";
    doc.save(`prescricao_${name}_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const now = new Date();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle>Pré-visualização da Prescrição</DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          {params ? (
            <div className="p-8 flex justify-center">
              <div className="w-full max-w-[210mm] bg-white text-slate-900 shadow-lg border rounded-sm p-10 min-h-[297mm] font-serif text-sm leading-relaxed">
                {/* Clinic Header */}
                <div className="text-center mb-1">
                  <h2 className="text-base font-bold font-sans">
                    {params.clinic?.name || "Clínica Médica"}
                  </h2>
                  {(params.clinic?.address || params.clinic?.phone || params.clinic?.email) && (
                    <p className="text-xs text-slate-500 mt-1">
                      {[params.clinic?.address, params.clinic?.phone && `Tel: ${params.clinic.phone}`, params.clinic?.email]
                        .filter(Boolean)
                        .join(" | ")}
                    </p>
                  )}
                  {params.clinic?.cnpj && (
                    <p className="text-xs text-slate-500">CNPJ: {params.clinic.cnpj}</p>
                  )}
                </div>

                <Separator className="my-4 bg-slate-300" />

                {/* Professional */}
                {params.professional?.name && (
                  <div className="mb-1">
                    <p className="font-bold font-sans text-sm">{params.professional.name}</p>
                    {params.professional.specialty && (
                      <p className="text-xs text-slate-600">Especialidade: {params.professional.specialty}</p>
                    )}
                  </div>
                )}

                <Separator className="my-4 bg-slate-300" />

                {/* Title */}
                <h3 className="text-center font-bold font-sans text-base tracking-wide my-6">
                  PRESCRIÇÃO MÉDICA
                </h3>

                {/* Patient */}
                <div className="space-y-1 mb-2">
                  <p>
                    <span className="font-bold">Paciente: </span>
                    {params.patient.name}
                  </p>
                  {params.patient.dob && (
                    <p>Data de Nascimento: {new Date(params.patient.dob).toLocaleDateString("pt-BR")}</p>
                  )}
                  {params.patient.cpf && <p>CPF: {params.patient.cpf}</p>}
                  <p>Data: {formatDateExtensive(now)}</p>
                </div>

                <Separator className="my-4 bg-slate-300" />

                {/* Rp/ */}
                <div className="mt-6">
                  <p className="font-bold text-base italic mb-4">Rp/</p>

                  <div className="space-y-5 pl-2">
                    {params.medications.map((med, i) => {
                      if (!med.name) return null;
                      return (
                        <div key={`${med.name}-${i}`}>
                          <p className="font-bold">
                            {i + 1}. {med.name} {med.dosage || ""}
                          </p>
                          <div className="pl-4 space-y-0.5 text-slate-700">
                            <p>Uso: {med.route}</p>
                            <p>Posologia: {med.frequency}</p>
                            <p>Duração: {med.duration}</p>
                            {med.notes && <p>Obs: {med.notes}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* General Notes */}
                {params.generalNotes && (
                  <>
                    <Separator className="my-6 bg-slate-300" />
                    <div>
                      <p className="font-bold mb-2">ORIENTAÇÕES:</p>
                      <p className="whitespace-pre-wrap text-slate-700">{params.generalNotes}</p>
                    </div>
                  </>
                )}

                {/* Signature */}
                <div className="mt-16 flex flex-col items-center">
                  <div className="w-48 border-t border-slate-400 pt-2 text-center">
                    {params.professional?.name && (
                      <p className="font-bold font-sans text-sm">{params.professional.name}</p>
                    )}
                    {params.professional?.specialty && (
                      <p className="text-xs text-slate-600">{params.professional.specialty}</p>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-8 text-center text-[10px] text-slate-400">
                  <p>
                    Prescrição gerada em: {now.toLocaleDateString("pt-BR")} às{" "}
                    {now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                  <p>Este documento possui validade legal e foi gerado eletronicamente.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground p-8">
              Não foi possível gerar a pré-visualização.
            </div>
          )}
        </ScrollArea>

        <DialogFooter className="px-6 py-3 border-t shrink-0 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="gap-1.5">
            <X className="h-4 w-4" /> Fechar
          </Button>
          <Button onClick={handleDownload} className="gap-1.5">
            <Download className="h-4 w-4" /> Baixar PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PrescriptionPreviewDialog;
