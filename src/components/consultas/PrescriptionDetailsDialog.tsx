import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Download, Copy, Pill, User, Clock, Calendar, FileSearch } from "lucide-react";
import PrescriptionPreviewDialog from "@/components/consultas/PrescriptionPreviewDialog";
import { generatePrescriptionPdf } from "@/utils/prescriptionPdf";
import type { PrescriptionPdfParams } from "@/utils/prescriptionPdf";

interface Medication {
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  notes?: string;
}

interface PrescriptionDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prescription: any;
  onDuplicate?: (prescription: any) => void;
  previewParams?: PrescriptionPdfParams | null;
  patientName?: string;
}

const PrescriptionDetailsDialog = ({
  open,
  onOpenChange,
  prescription,
  onDuplicate,
  previewParams,
  patientName,
}: PrescriptionDetailsDialogProps) => {
  const [showPreview, setShowPreview] = useState(false);
  if (!prescription) return null;

  const meds = (prescription.medications as Medication[]) || [];
  const createdAt = new Date(prescription.created_at);
  const professionalName = prescription.professionals?.name;
  const professionalSpecialty = prescription.professionals?.specialty;

  const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
    finalizada: { label: "Finalizada", variant: "default" },
    gerada: { label: "Gerada", variant: "default" },
    rascunho: { label: "Rascunho", variant: "secondary" },
  };

  const status = statusConfig[prescription.status] || statusConfig.rascunho;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pill className="h-5 w-5" />
            Detalhes da Prescrição
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Metadata */}
          <Card>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">
                    {createdAt.toLocaleDateString("pt-BR")} às{" "}
                    {createdAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <Badge variant={status.variant}>{status.label}</Badge>
              </div>

              {professionalName && (
                <div className="flex items-center gap-2 text-sm">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {professionalName}
                    {professionalSpecialty && (
                      <span className="text-muted-foreground"> • {professionalSpecialty}</span>
                    )}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Medications */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold flex items-center gap-1.5">
              <Pill className="h-4 w-4" />
              Medicamentos ({meds.length})
            </h4>
            {meds.map((med, i) => (
              <Card key={i}>
                <CardContent className="p-3 space-y-1">
                  <p className="text-sm font-semibold">
                    {i + 1}. {med.name} {med.dosage && `- ${med.dosage}`}
                  </p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                    {med.route && <p>Via: {med.route}</p>}
                    {med.frequency && <p>Posologia: {med.frequency}</p>}
                    {med.duration && <p>Duração: {med.duration}</p>}
                  </div>
                  {med.notes && (
                    <p className="text-xs text-muted-foreground italic">Obs: {med.notes}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* General notes */}
          {prescription.general_notes && (
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">Orientações Gerais</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {prescription.general_notes}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 flex-wrap">
          {previewParams && (
            <Button variant="outline" className="gap-1.5" onClick={() => setShowPreview(true)}>
              <FileSearch className="h-4 w-4" /> Visualizar PDF
            </Button>
          )}
          {prescription.pdf_url && (
            <Button variant="outline" className="gap-1.5" asChild>
              <a href={prescription.pdf_url} target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4" /> Download PDF
              </a>
            </Button>
          )}
          {onDuplicate && (
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => {
                onDuplicate(prescription);
                onOpenChange(false);
              }}
            >
              <Copy className="h-4 w-4" /> Duplicar
            </Button>
          )}
          <Button onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>

      <PrescriptionPreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        params={previewParams || null}
        patientName={patientName}
      />
    </Dialog>
  );
};

export default PrescriptionDetailsDialog;
