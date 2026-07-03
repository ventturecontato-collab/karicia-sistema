import { useState, useMemo } from "react";
import DOMPurify from "dompurify";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, ArrowRight, ArrowLeft, Check, Loader2, PenTool } from "lucide-react";
import { useConsentTemplates, useCreatePatientConsent } from "@/hooks/useConsents";
import { useAuth } from "@/hooks/useAuth";
import { uploadToStorage } from "@/utils/fileUpload";
import { toast } from "sonner";
import { generateConsentPdf } from "@/utils/consentPdf";
import SignaturePad from "@/components/consultas/SignaturePad";
import { format } from "date-fns";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  patientCpf?: string | null;
  clinicName?: string;
  professionalName?: string;
  professionalId?: string;
  consultationId?: string;
}

type Step = "select" | "preview" | "sign" | "done";

export default function ConsentFormDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  patientCpf,
  clinicName,
  professionalName,
  professionalId,
  consultationId,
}: Props) {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id || "";
  const { data: templates = [] } = useConsentTemplates();
  const createConsent = useCreatePatientConsent();

  const [step, setStep] = useState<Step>("select");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [witnessName, setWitnessName] = useState("");
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  // Render template with variables.
  // SEGURANCA: content_html vem do banco (editavel por admin da clinica).
  // Sanitizamos com DOMPurify antes de injetar via dangerouslySetInnerHTML —
  // sem isso, um template com <script>/<img onerror> executaria JS e poderia
  // roubar o JWT do localStorage (XSS armazenado).
  const renderedHtml = useMemo(() => {
    if (!selectedTemplate) return "";
    const raw = selectedTemplate.content_html
      .replace(/\{\{patient_name\}\}/g, patientName)
      .replace(/\{\{patient_cpf\}\}/g, patientCpf || "---")
      .replace(/\{\{professional_name\}\}/g, professionalName || "---")
      .replace(/\{\{clinic_name\}\}/g, clinicName || "---")
      .replace(/\{\{procedure_date\}\}/g, format(new Date(), "dd/MM/yyyy"))
      .replace(/\{\{procedure_details\}\}/g, "");
    return DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
  }, [selectedTemplate, patientName, patientCpf, professionalName, clinicName]);

  const handleSign = async (sigData: string) => {
    if (isSaving) return; // Guard against double-submit
    setSignatureData(sigData);
    setSignatureOpen(false);
    setIsSaving(true);

    try {
      // 1. Upload signature image to storage
      const sigBlob = await (await fetch(sigData)).blob();
      const sigFile = new File([sigBlob], "signature.png", { type: "image/png" });
      const sigPath = `${clinicId}/${patientId}/consents/${Date.now()}_signature.png`;
      await uploadToStorage("patient-files", sigPath, sigFile);

      // 2. Generate PDF
      const pdfDataUri = generateConsentPdf({
        clinic: { name: clinicName || "Clinica", address: null, phone: null, cnpj: null },
        professional: professionalName ? { name: professionalName } : null,
        patient: { name: patientName, cpf: patientCpf },
        title: selectedTemplate?.title || "Termo de Consentimento",
        contentText: renderedHtml,
        signatureDataUrl: sigData,
        signedAt: new Date(),
        witnessName: witnessName || undefined,
      });

      // 3. Upload PDF to storage
      const pdfBlob = await (await fetch(pdfDataUri)).blob();
      const pdfFile = new File([pdfBlob], "consent.pdf", { type: "application/pdf" });
      const pdfPath = `${clinicId}/${patientId}/consents/${Date.now()}_consent.pdf`;
      await uploadToStorage("patient-files", pdfPath, pdfFile);

      // 4. Create consent record
      await createConsent.mutateAsync({
        patientId,
        templateId: selectedTemplateId || undefined,
        consultationId,
        professionalId,
        renderedContentHtml: renderedHtml,
        signatureImageUrl: sigPath,
        witnessName: witnessName || undefined,
        pdfUrl: pdfPath,
      });

      setStep("done");
    } catch (err) {
      console.error("[ConsentFormDialog] Error saving consent:", err);
      toast.error("Erro ao salvar consentimento. Tente novamente.");
      setStep("preview");
      setSignatureData(null);
    } finally {
      setIsSaving(false);
    }
  };

  const resetAndClose = () => {
    setStep("select");
    setSelectedTemplateId("");
    setWitnessName("");
    setSignatureData(null);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => { if (!v) resetAndClose(); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {step === "select" && "Selecionar Termo de Consentimento"}
              {step === "preview" && "Revisar Consentimento"}
              {step === "sign" && "Assinar Consentimento"}
              {step === "done" && "Consentimento Assinado"}
            </DialogTitle>
          </DialogHeader>

          {/* Step 1: Select template */}
          {step === "select" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Template</Label>
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um termo de consentimento" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.title}
                        {t.procedure_type && ` (${t.procedure_type})`}
                        {!t.clinic_id && " — Padrao"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedTemplate && (
                <Card className="bg-muted/30">
                  <CardContent className="p-3 text-sm">
                    <p><strong>Tipo:</strong> {selectedTemplate.procedure_type || "Geral"}</p>
                    <p><strong>Versao:</strong> {selectedTemplate.version}</p>
                    <p><strong>Origem:</strong> {selectedTemplate.clinic_id ? "Personalizado" : "Padrao do sistema"}</p>
                  </CardContent>
                </Card>
              )}

              <div className="space-y-2">
                <Label>Testemunha (opcional)</Label>
                <Input
                  value={witnessName}
                  onChange={(e) => setWitnessName(e.target.value)}
                  placeholder="Nome da testemunha"
                />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={resetAndClose}>Cancelar</Button>
                <Button
                  onClick={() => setStep("preview")}
                  disabled={!selectedTemplateId}
                  className="gap-1"
                >
                  Revisar <ArrowRight className="h-4 w-4" />
                </Button>
              </DialogFooter>
            </div>
          )}

          {/* Step 2: Preview rendered content */}
          {step === "preview" && (
            <div className="space-y-4">
              <Card>
                <CardContent className="p-4 prose prose-sm max-w-none">
                  <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
                </CardContent>
              </Card>

              <div className="p-3 bg-muted/30 rounded-lg text-sm text-muted-foreground">
                <p>Paciente: <strong>{patientName}</strong></p>
                {patientCpf && <p>CPF: <strong>{patientCpf}</strong></p>}
                {professionalName && <p>Profissional: <strong>{professionalName}</strong></p>}
                <p>Data: <strong>{format(new Date(), "dd/MM/yyyy HH:mm")}</strong></p>
                {witnessName && <p>Testemunha: <strong>{witnessName}</strong></p>}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setStep("select")} className="gap-1">
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </Button>
                <Button onClick={() => setSignatureOpen(true)} className="gap-1">
                  <PenTool className="h-4 w-4" /> Assinar
                </Button>
              </DialogFooter>
            </div>
          )}

          {/* Step 3: Saving state */}
          {step === "sign" && isSaving && (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground">Salvando consentimento e gerando PDF...</p>
            </div>
          )}

          {/* Step 4: Done */}
          {step === "done" && (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Consentimento assinado com sucesso!</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  O PDF foi gerado e salvo no prontuario do paciente.
                </p>
              </div>
              <Button onClick={resetAndClose}>Fechar</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Signature pad dialog */}
      <SignaturePad
        open={signatureOpen}
        onOpenChange={(v) => {
          setSignatureOpen(v);
          if (!v && !signatureData) setStep("preview");
        }}
        onSave={(data) => {
          setStep("sign");
          handleSign(data);
        }}
        signerName={patientName}
        signerDocument={patientCpf || undefined}
        title="Assinatura do Paciente"
      />
    </>
  );
}
