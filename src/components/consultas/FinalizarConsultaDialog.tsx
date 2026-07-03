import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CheckCircle2, AlertTriangle, CalendarDays, DollarSign, PenTool, FileText, ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useFinishConsultation, useConsultationSignatures, type ConsultationWithDetails } from "@/hooks/useConsultations";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { pushAppointmentToGoogle } from "@/hooks/useGoogleCalendar";
import { toast } from "sonner";
import SignaturePad from "./SignaturePad";

interface FinalizarConsultaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultation: ConsultationWithDetails;
  onFinished?: () => void;
}

const PAYMENT_METHODS = [
  "Dinheiro", "Cartão de Crédito", "Cartão de Débito", "PIX", "Plano de Saúde", "Boleto",
];

interface CheckItem {
  label: string;
  done: boolean;
  warning?: boolean;
}

const FinalizarConsultaDialog = ({ open, onOpenChange, consultation, onFinished }: FinalizarConsultaDialogProps) => {
  const finishConsultation = useFinishConsultation();
  const { profile } = useAuth();
  const { data: signatures = [] } = useConsultationSignatures(consultation.id);

  const [value, setValue] = useState(consultation.value?.toString() || "");
  const [paymentMethod, setPaymentMethod] = useState(consultation.payment_method || "");
  const [paymentStatus, setPaymentStatus] = useState(consultation.payment_status || "pendente");
  const [createFinancial, setCreateFinancial] = useState(true);

  // Return
  const [needsReturn, setNeedsReturn] = useState(consultation.return_needed || false);
  const [returnDate, setReturnDate] = useState<Date | undefined>(
    consultation.return_date ? new Date(consultation.return_date) : undefined
  );

  // Signatures
  const [showSignature, setShowSignature] = useState(false);
  const [signatureTarget, setSignatureTarget] = useState<"professional" | "patient">("professional");

  // Notes
  const [finalNotes, setFinalNotes] = useState("");

  // Prescriptions count
  const [prescriptionCount, setPrescriptionCount] = useState(0);
  useEffect(() => {
    if (!open) return;
    (supabase.from("prescriptions") as any)
      .select("id", { count: "exact", head: true })
      .eq("consultation_id", consultation.id)
      .then(({ count }: any) => setPrescriptionCount(count || 0));
  }, [open, consultation.id]);

  // Duration
  const getDuration = () => {
    if (!consultation.started_at) return null;
    const start = new Date(consultation.started_at).getTime();
    const end = Date.now();
    const mins = Math.floor((end - start) / 60000);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}min` : `${m}min`;
  };

  const profSigned = signatures.some((s) => s.signer_type === "professional");
  const patientSigned = signatures.some((s) => s.signer_type === "patient");

  const checklist: CheckItem[] = [
    { label: "Anamnese preenchida", done: !!consultation.chief_complaint },
    { label: "Exame físico realizado", done: !!(consultation.physical_exam_general || (consultation.physical_exam as any)?.fc) },
    { label: "Diagnóstico definido", done: (consultation.diagnoses?.length || 0) > 0 },
    { label: "Conduta registrada", done: !!consultation.conduct },
    { label: "Prescrição gerada", done: prescriptionCount > 0 },
    { label: "Pagamento registrado", done: paymentStatus === "pago" || paymentStatus === "plano_saude", warning: paymentStatus === "pendente" },
    { label: "Assinatura do paciente", done: patientSigned, warning: !patientSigned },
  ];

  const handleSignatureSave = async (data: string, type: string) => {
    try {
      await (supabase.from("consultation_signatures") as any).insert({
        consultation_id: consultation.id,
        clinic_id: profile?.clinic_id,
        signer_type: signatureTarget,
        signer_name: signatureTarget === "professional"
          ? consultation.professional?.name || "Profissional"
          : consultation.patient?.full_name || "Paciente",
        signer_document: signatureTarget === "patient" ? consultation.patient?.cpf : null,
        signature_data: data,
        signature_type: type,
        user_agent: navigator.userAgent,
        ip_address: null,
      });
    } catch {}
  };

  const handleFinish = async () => {
    // Create return appointment if needed
    if (needsReturn && returnDate && profile?.clinic_id) {
      try {
        const { data: returnApt } = await supabase
          .from("appointments")
          .insert({
            clinic_id: profile.clinic_id,
            patient_id: consultation.patient_id!,
            professional_id: consultation.professional_id,
            date: returnDate.toISOString(),
            duration_minutes: 30,
            status: "agendada",
            type: "retorno",
            appointment_type: "Retorno",
            reason: "Retorno de consulta",
          } as any)
          .select("id")
          .single();

        if (returnApt?.id) {
          pushAppointmentToGoogle(profile.clinic_id, returnApt.id).then((result) => {
            if (!result.synced && result.error) {
              toast.warning(
                "Retorno salvo, mas falhou ao sincronizar com Google Calendar.",
              );
            }
          });
        }
      } catch (err) {
        console.error("Failed to create return appointment:", err);
      }
    }

    await finishConsultation.mutateAsync({
      id: consultation.id,
      value: value ? parseFloat(value) : undefined,
      payment_method: paymentMethod || undefined,
      payment_status: paymentStatus,
      create_financial: createFinancial,
    });

    // Save final notes to timeline
    if (finalNotes.trim() && profile?.clinic_id) {
      await supabase.from("consultation_timeline" as any).insert({
        consultation_id: consultation.id,
        clinic_id: profile.clinic_id,
        event_type: "observacao",
        description: finalNotes,
        created_by: null,
      } as any);
    }

    onOpenChange(false);
    onFinished?.();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Finalizar Consulta</DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            {/* Checklist */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ClipboardList className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-sm">Checklist</span>
                </div>
                <div className="grid gap-1.5">
                  {checklist.map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      {item.done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      ) : (
                        <AlertTriangle className={`h-4 w-4 shrink-0 ${item.warning ? "text-amber-500" : "text-muted-foreground"}`} />
                      )}
                      <span className={item.done ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Summary */}
            <Card className="bg-muted/30">
              <CardContent className="p-3 text-sm space-y-1">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="font-semibold">Resumo</span>
                </div>
                <p><strong>Paciente:</strong> {consultation.patient?.full_name || "-"}</p>
                <p><strong>Profissional:</strong> {consultation.professional?.name || "-"}</p>
                {getDuration() && <p><strong>Duração:</strong> {getDuration()}</p>}
                <p><strong>Diagnósticos:</strong> {consultation.diagnoses?.length || 0}</p>
                <p><strong>Prescrições:</strong> {prescriptionCount}</p>
              </CardContent>
            </Card>

            {/* Payment */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" />
                <Label className="font-semibold">Pagamento</Label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Valor (R$)</Label>
                  <Input type="number" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Forma de Pagamento</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Status</Label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pendente">A receber</SelectItem>
                      <SelectItem value="pago">Pago</SelectItem>
                      <SelectItem value="plano_saude">Plano de Saúde</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="createFin" checked={createFinancial} onCheckedChange={(v) => setCreateFinancial(!!v)} />
                <Label htmlFor="createFin" className="text-sm font-normal">Gerar lançamento no financeiro</Label>
              </div>
            </div>

            {/* Return */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                <Label className="font-semibold">Agendar Retorno</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="needsReturn" checked={needsReturn} onCheckedChange={(v) => setNeedsReturn(!!v)} />
                <Label htmlFor="needsReturn" className="text-sm font-normal">Paciente precisa retornar</Label>
              </div>
              {needsReturn && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {returnDate ? format(returnDate, "dd/MM/yyyy", { locale: ptBR }) : "Selecionar data"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={returnDate}
                      onSelect={setReturnDate}
                      disabled={(date) => date < new Date()}
                      locale={ptBR}
                    />
                  </PopoverContent>
                </Popover>
              )}
            </div>

            {/* Signatures */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <PenTool className="h-4 w-4 text-primary" />
                <Label className="font-semibold">Assinaturas</Label>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  {profSigned ? (
                    <Badge variant="outline" className="gap-1 text-emerald-600 border-emerald-200 bg-emerald-50">
                      <CheckCircle2 className="h-3 w-3" /> Profissional assinado
                    </Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => { setSignatureTarget("professional"); setShowSignature(true); }}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      Assinar como Profissional
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {patientSigned ? (
                    <Badge variant="outline" className="gap-1 text-emerald-600 border-emerald-200 bg-emerald-50">
                      <CheckCircle2 className="h-3 w-3" /> Paciente assinado
                    </Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => { setSignatureTarget("patient"); setShowSignature(true); }}
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      Solicitar Assinatura do Paciente
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Final notes */}
            <div className="space-y-2">
              <Label className="font-semibold text-sm">Observações Finais (opcional)</Label>
              <Textarea
                value={finalNotes}
                onChange={(e) => setFinalNotes(e.target.value)}
                placeholder="Ex: Paciente orientado sobre dieta..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={handleFinish} disabled={finishConsultation.isPending} className="gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              {finishConsultation.isPending ? "Finalizando..." : "Finalizar Consulta"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showSignature && (
        <SignaturePad
          open={showSignature}
          onOpenChange={setShowSignature}
          onSave={handleSignatureSave}
          signerName={
            signatureTarget === "professional"
              ? consultation.professional?.name || ""
              : consultation.patient?.full_name || ""
          }
          signerDocument={
            signatureTarget === "patient" ? consultation.patient?.cpf || undefined : undefined
          }
          title={signatureTarget === "professional" ? "Assinatura do Profissional" : "Assinatura do Paciente"}
        />
      )}
    </>
  );
};

export default FinalizarConsultaDialog;
