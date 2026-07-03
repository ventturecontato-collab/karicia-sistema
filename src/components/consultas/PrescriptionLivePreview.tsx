import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ZoomIn, ZoomOut, RotateCcw, Download } from "lucide-react";
import type { Medication } from "./PrescriptionEditor";

const formatDateExtensive = (date: Date) => {
  const months = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return `${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
};

interface PrescriptionLivePreviewProps {
  medications: Medication[];
  generalNotes: string;
  patientName: string;
  patientDob?: string | null;
  patientCpf?: string | null;
  professionalName?: string;
  professionalSpecialty?: string | null;
  clinicName?: string;
  clinicAddress?: string | null;
  clinicPhone?: string | null;
  clinicEmail?: string | null;
  clinicCnpj?: string | null;
  onDownload?: () => void;
}

const PrescriptionLivePreview = ({
  medications,
  generalNotes,
  patientName,
  patientDob,
  patientCpf,
  professionalName,
  professionalSpecialty,
  clinicName,
  clinicAddress,
  clinicPhone,
  clinicEmail,
  clinicCnpj,
  onDownload,
}: PrescriptionLivePreviewProps) => {
  const [zoom, setZoom] = useState(90);
  const now = new Date();

  const filledMeds = medications.filter((m) => m.name);

  const clinicInfo = [clinicAddress, clinicPhone && `Tel: ${clinicPhone}`, clinicEmail].filter(Boolean).join(" | ");

  return (
    <div className="flex flex-col h-full bg-muted/30">
      {/* Controls */}
      <div className="flex items-center justify-between px-3 py-2 border-b bg-background shrink-0">
        <span className="text-xs font-medium text-muted-foreground">Preview</span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom((z) => Math.max(50, z - 10))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <button className="text-xs min-w-[40px] text-center text-muted-foreground hover:text-foreground" onClick={() => setZoom(90)}>
            {zoom}%
          </button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom((z) => Math.min(150, z + 10))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(90)}>
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          {onDownload && (
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDownload}>
              <Download className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* A4 Preview */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 flex justify-center">
          <div
            className="bg-white text-slate-900 shadow-lg border rounded-sm font-serif text-sm leading-relaxed origin-top"
            style={{
              width: "210mm",
              minHeight: "297mm",
              padding: "10mm",
              transform: `scale(${zoom / 100})`,
              transformOrigin: "top center",
            }}
          >
            {/* Clinic Header */}
            <div className="text-center mb-1">
              <h2 className="text-base font-bold font-sans">{clinicName || "Clínica Médica"}</h2>
              {clinicInfo && <p className="text-xs text-slate-500 mt-1">{clinicInfo}</p>}
              {clinicCnpj && <p className="text-xs text-slate-500">CNPJ: {clinicCnpj}</p>}
            </div>

            <Separator className="my-4 bg-slate-300" />

            {/* Professional */}
            {professionalName && (
              <div className="mb-1">
                <p className="font-bold font-sans text-sm">{professionalName}</p>
                {professionalSpecialty && <p className="text-xs text-slate-600">Especialidade: {professionalSpecialty}</p>}
              </div>
            )}

            <Separator className="my-4 bg-slate-300" />

            <h3 className="text-center font-bold font-sans text-base tracking-wide my-6">PRESCRIÇÃO MÉDICA</h3>

            {/* Patient */}
            <div className="space-y-1 mb-2">
              <p><span className="font-bold">Paciente: </span>{patientName}</p>
              {patientDob && <p>Data de Nascimento: {new Date(patientDob).toLocaleDateString("pt-BR")}</p>}
              {patientCpf && <p>CPF: {patientCpf}</p>}
              <p>Data: {formatDateExtensive(now)}</p>
            </div>

            <Separator className="my-4 bg-slate-300" />

            {/* Rp/ */}
            <div className="mt-6">
              <p className="font-bold text-base italic mb-4">Rp/</p>
              {filledMeds.length > 0 ? (
                <div className="space-y-5 pl-2">
                  {filledMeds.map((med, i) => (
                    <div key={`${med.name}-${i}`}>
                      <p className="font-bold">{i + 1}. {med.name} {med.dosage || ""}</p>
                      <div className="pl-4 space-y-0.5 text-slate-700">
                        <p>Uso: {med.route}</p>
                        {med.frequency && <p>Posologia: {med.frequency}</p>}
                        {med.duration && <p>Duração: {med.duration}</p>}
                        {med.notes && <p>Obs: {med.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic pl-2">Nenhum medicamento adicionado</p>
              )}
            </div>

            {/* General Notes */}
            {generalNotes && (
              <>
                <Separator className="my-6 bg-slate-300" />
                <div>
                  <p className="font-bold mb-2">ORIENTAÇÕES:</p>
                  <p className="whitespace-pre-wrap text-slate-700">{generalNotes}</p>
                </div>
              </>
            )}

            {/* Signature */}
            <div className="mt-16 flex flex-col items-center">
              <div className="w-48 border-t border-slate-400 pt-2 text-center">
                {professionalName && <p className="font-bold font-sans text-sm">{professionalName}</p>}
                {professionalSpecialty && <p className="text-xs text-slate-600">{professionalSpecialty}</p>}
              </div>
            </div>

            {/* Footer */}
            <div className="mt-8 text-center text-[10px] text-slate-400">
              <p>Prescrição gerada em: {now.toLocaleDateString("pt-BR")} às {now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p>
              <p>Este documento possui validade legal e foi gerado eletronicamente.</p>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
};

export default PrescriptionLivePreview;
