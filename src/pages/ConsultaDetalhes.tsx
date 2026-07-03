import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Play, User, CalendarDays, Stethoscope, DollarSign, FileText, Paperclip, PenTool, Clock, FileDown, Eye, Pill } from "lucide-react";
import { format, parseISO, differenceInYears } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQuery } from "@tanstack/react-query";
import {
  useConsultation,
  useStartAttendance,
  useConsultationTimeline,
  useConsultationAttachments,
  useConsultationSignatures,
  CONSULTATION_STATUS_CONFIG,
} from "@/hooks/useConsultations";
import AnamneseForm from "@/components/consultas/AnamneseForm";
import ExameFisicoForm from "@/components/consultas/ExameFisicoForm";
import DiagnosticoForm from "@/components/consultas/DiagnosticoForm";
import CondutaForm from "@/components/consultas/CondutaForm";
import PrescricaoDialog from "@/components/consultas/PrescricaoDialog";
import FinalizarConsultaDialog from "@/components/consultas/FinalizarConsultaDialog";
import SignaturePad from "@/components/consultas/SignaturePad";
import TimelineView from "@/components/consultas/TimelineView";
import AttachmentsSection from "@/components/consultas/AttachmentsSection";
import PrescriptionDetailsDialog from "@/components/consultas/PrescriptionDetailsDialog";
import PrescriptionPreviewDialog from "@/components/consultas/PrescriptionPreviewDialog";
import { downloadPrescriptionPdf } from "@/utils/prescriptionPdf";
import type { PrescriptionPdfParams } from "@/utils/prescriptionPdf";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const ConsultaDetalhes = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const qc = useQueryClient();

  const { data: consultation, isLoading, isError, refetch } = useConsultation(id);
  const startAttendance = useStartAttendance();
  const { data: timeline = [] } = useConsultationTimeline(id);
  const { data: attachments = [] } = useConsultationAttachments(id);
  const { data: signatures = [] } = useConsultationSignatures(id);

  const [showPrescription, setShowPrescription] = useState(false);
  const [showFinalize, setShowFinalize] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [signatureTarget, setSignatureTarget] = useState<"professional" | "patient">("professional");
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);
  const [previewParams, setPreviewParams] = useState<PrescriptionPdfParams | null>(null);

  // Fetch prescriptions for this consultation
  const { data: prescriptions = [] } = useQuery({
    queryKey: ["prescriptions", "consultation", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("consultation_id", id!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  if (isLoading || (!consultation && !isError)) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (isError || !consultation) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-sm text-muted-foreground mb-4">Erro ao carregar consulta.</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar Novamente</Button>
      </div>
    );
  }

  const statusCfg = CONSULTATION_STATUS_CONFIG[consultation.status] || CONSULTATION_STATUS_CONFIG.pendente;
  const apptDate = consultation.appointment?.date ? parseISO(consultation.appointment.date) : null;
  const patientAge = consultation.patient?.date_of_birth
    ? differenceInYears(new Date(), parseISO(consultation.patient.date_of_birth))
    : null;

  const isActive = consultation.status === "em_atendimento";
  const isDone = consultation.status === "finalizada";
  const canStart = consultation.status === "pendente" || consultation.status === "confirmada";

  const handleSaveSignature = async (signatureData: string, signatureType: string) => {
    try {
      await (supabase.from("consultation_signatures" as any) as any).insert({
        consultation_id: id,
        clinic_id: profile?.clinic_id,
        signer_type: signatureTarget,
        signer_name: signatureTarget === "professional"
          ? consultation.professional?.name || "Profissional"
          : consultation.patient?.full_name || "Paciente",
        signer_document: signatureTarget === "patient" ? consultation.patient?.cpf : null,
        signature_data: signatureData,
        signature_type: signatureType,
        user_agent: navigator.userAgent,
        ip_address: null,
      });
      qc.invalidateQueries({ queryKey: ["consultation-signatures"] });
      toast.success("Assinatura salva!");
    } catch {
      toast.error("Erro ao salvar assinatura");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Breadcrumb & Header */}
      <div>
        <Button variant="ghost" size="sm" className="gap-1.5 mb-2 text-muted-foreground" onClick={() => navigate("/consultas")}>
          <ArrowLeft className="h-4 w-4" />
          Voltar às Consultas
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{consultation.patient?.full_name || "Consulta"}</h1>
              <Badge className={`${statusCfg.bgClass} border-0 font-semibold`}>{statusCfg.label}</Badge>
            </div>
            {apptDate && (
              <p className="text-sm text-muted-foreground">
                {format(apptDate, "EEEE, dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {canStart && (
              <Button className="gap-1.5" onClick={() => startAttendance.mutate(consultation.id, { onSuccess: () => navigate(`/consultas/${id}/atender`) })}>
                <Play className="h-4 w-4" />
                Iniciar Atendimento
              </Button>
            )}
            {isActive && (
              <Button className="gap-1.5" onClick={() => navigate(`/consultas/${id}/atender`)}>
                <Play className="h-4 w-4" />
                Continuar Atendimento
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="info">
        <ScrollableTabs>
          <TabsList className="inline-flex w-auto min-w-full">
            <TabsTrigger value="info" className="gap-1.5"><User className="h-3.5 w-3.5" />Informações</TabsTrigger>
            <TabsTrigger value="clinical" className="gap-1.5" disabled={canStart}><Stethoscope className="h-3.5 w-3.5" />Anamnese</TabsTrigger>
            <TabsTrigger value="prescriptions" className="gap-1.5"><FileText className="h-3.5 w-3.5" />Prescrições</TabsTrigger>
            <TabsTrigger value="attachments" className="gap-1.5"><Paperclip className="h-3.5 w-3.5" />Anexos</TabsTrigger>
            <TabsTrigger value="signatures" className="gap-1.5"><PenTool className="h-3.5 w-3.5" />Assinaturas</TabsTrigger>
            <TabsTrigger value="timeline" className="gap-1.5"><Clock className="h-3.5 w-3.5" />Timeline</TabsTrigger>
          </TabsList>
        </ScrollableTabs>

        {/* Info Tab */}
        <TabsContent value="info" className="space-y-4 mt-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Appointment Details */}
            <Card>
              <CardHeader><CardTitle className="text-base">Dados da Consulta</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {apptDate && (
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    <span>{format(apptDate, "dd/MM/yyyy 'às' HH:mm")}</span>
                    {consultation.appointment?.duration_minutes && <span className="text-muted-foreground">({consultation.appointment.duration_minutes}min)</span>}
                  </div>
                )}
                {consultation.professional && (
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-muted-foreground" />
                    <span>{consultation.professional.name}</span>
                    {consultation.professional.specialty && <span className="text-muted-foreground">- {consultation.professional.specialty}</span>}
                  </div>
                )}
                {consultation.appointment?.appointment_type && <p>Tipo: {consultation.appointment.appointment_type}</p>}
                {consultation.chief_complaint && <p>Motivo: {consultation.chief_complaint}</p>}
                {consultation.notes && <p className="text-muted-foreground">Obs: {consultation.notes}</p>}
              </CardContent>
            </Card>

            {/* Patient */}
            {consultation.patient && (
              <Card>
                <CardHeader><CardTitle className="text-base">Paciente</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{consultation.patient.full_name}{patientAge !== null ? `, ${patientAge} anos` : ""}</p>
                      {consultation.patient.cpf && <p className="text-muted-foreground">CPF: {consultation.patient.cpf}</p>}
                    </div>
                  </div>
                  {consultation.patient.phone && <p>📱 {consultation.patient.phone}</p>}
                  {consultation.patient.email && <p>📧 {consultation.patient.email}</p>}
                  {consultation.patient.insurance_name && <p>🏥 {consultation.patient.insurance_name}</p>}
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => navigate(`/pacientes/${consultation.patient?.id}`)}>
                    Abrir Prontuário
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Financial */}
            <Card>
              <CardHeader><CardTitle className="text-base">Financeiro</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">
                    {consultation.value != null ? `R$ ${consultation.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "Não definido"}
                  </span>
                </div>
                {consultation.payment_method && <p>Forma: {consultation.payment_method}</p>}
                <p>Status: <span className={consultation.payment_status === "pago" ? "text-success font-medium" : "text-destructive font-medium"}>
                  {consultation.payment_status === "pago" ? "Pago" : consultation.payment_status === "plano_saude" ? "Plano de Saúde" : "Não pago"}
                </span></p>
                {!isDone && (
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => setShowFinalize(true)}>
                    Registrar Pagamento
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Clinical Tab */}
        <TabsContent value="clinical" className="space-y-6 mt-4">
          <AnamneseForm
            data={{
              chief_complaint: consultation.chief_complaint || "",
              history_current_disease: consultation.history_current_disease || "",
              past_history: consultation.past_history || "",
              current_medications: consultation.current_medications || "",
              allergies: consultation.allergies || "",
            }}
            onChange={() => {}}
            readOnly
          />
          <ExameFisicoForm
            vitalSigns={consultation.physical_exam || {}}
            examGeneral={consultation.physical_exam_general || ""}
            examSpecific={consultation.physical_exam_specific || ""}
            onVitalSignChange={() => {}}
            onExamGeneralChange={() => {}}
            onExamSpecificChange={() => {}}
            readOnly
          />
          <DiagnosticoForm diagnoses={consultation.diagnoses || []} onChange={() => {}} readOnly />
          <CondutaForm
            conduct={consultation.conduct || ""}
            orientations={consultation.patient_orientations || ""}
            returnNeeded={consultation.return_needed}
            returnDate={consultation.return_date}
            examsRequested={consultation.exams_requested}
            examRequests={consultation.exam_requests || ""}
            onChange={() => {}}
            readOnly
          />
        </TabsContent>

        {/* Prescriptions Tab */}
        <TabsContent value="prescriptions" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Prescrições</h3>
            {!isDone && (
              <Button size="sm" className="gap-1.5" onClick={() => setShowPrescription(true)}>
                <FileText className="h-3.5 w-3.5" />
                Nova Prescrição
              </Button>
            )}
          </div>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma prescrição registrada.</p>
          ) : (
            <div className="space-y-3">
              {prescriptions.map((rx: any) => {
                const meds = (rx.medications as any[]) || [];
                const medNames = meds.slice(0, 2).map((m: any) => m.name).join(", ");
                const createdAt = new Date(rx.created_at);
                return (
                  <Card key={rx.id}>
                    <CardContent className="p-4 flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Pill className="h-4 w-4 text-primary" />
                          <span className="font-medium text-sm">
                            {meds.length} medicamento{meds.length !== 1 ? "s" : ""}
                          </span>
                          <Badge variant={rx.status === "finalizada" ? "default" : "secondary"} className="text-xs">
                            {rx.status === "finalizada" ? "Finalizada" : "Rascunho"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {medNames}{meds.length > 2 ? ` +${meds.length - 2}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(createdAt, "dd/MM/yyyy 'às' HH:mm")}
                          {consultation.professional?.name && ` • ${consultation.professional.name}`}
                        </p>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Detalhes" aria-label="Ver detalhes da prescrição" onClick={() => setSelectedPrescription(rx)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="Visualizar PDF"
                          aria-label="Visualizar PDF da prescrição"
                          onClick={async () => {
                            let clinicData = null;
                            if (profile?.clinic_id) {
                              const { data } = await supabase.from("clinics").select("name, address, phone, email, cnpj").eq("id", profile.clinic_id).single();
                              clinicData = data;
                            }
                            setPreviewParams({
                              clinic: clinicData,
                              professional: consultation.professional ? { name: consultation.professional.name, specialty: consultation.professional.specialty } : null,
                              patient: {
                                name: consultation.patient?.full_name || "",
                                cpf: consultation.patient?.cpf,
                                dob: consultation.patient?.date_of_birth,
                              },
                              medications: meds,
                              generalNotes: rx.general_notes,
                            });
                          }}
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="Baixar PDF"
                          aria-label="Baixar PDF da prescrição"
                          onClick={async () => {
                            let clinicData = null;
                            if (profile?.clinic_id) {
                              const { data } = await supabase.from("clinics").select("name, address, phone, email, cnpj").eq("id", profile.clinic_id).single();
                              clinicData = data;
                            }
                            downloadPrescriptionPdf({
                              clinic: clinicData,
                              professional: consultation.professional ? { name: consultation.professional.name, specialty: consultation.professional.specialty } : null,
                              patient: {
                                name: consultation.patient?.full_name || "",
                                cpf: consultation.patient?.cpf,
                                dob: consultation.patient?.date_of_birth,
                              },
                              medications: meds,
                              generalNotes: rx.general_notes,
                            }, consultation.patient?.full_name || "paciente");
                          }}
                        >
                          <FileDown className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Attachments Tab */}
        <TabsContent value="attachments" className="mt-4">
          <AttachmentsSection consultationId={consultation.id} attachments={attachments} />
        </TabsContent>

        {/* Signatures Tab */}
        <TabsContent value="signatures" className="mt-4 space-y-6">
          <h3 className="font-semibold">Assinaturas Digitais</h3>

          {/* Existing signatures */}
          {signatures.map((sig) => (
            <Card key={sig.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-medium">{sig.signer_type === "professional" ? "👨‍⚕️ Profissional" : "👤 Paciente"}</p>
                    <p className="text-sm">{sig.signer_name}</p>
                    {sig.signer_document && <p className="text-xs text-muted-foreground">{sig.signer_document}</p>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(parseISO(sig.signed_at), "dd/MM/yyyy 'às' HH:mm")}
                  </p>
                </div>
                <img src={sig.signature_data} alt="Assinatura" className="max-h-24 rounded border" />
              </CardContent>
            </Card>
          ))}

          {/* Add signature */}
          {!isDone && (
            <div className="space-y-4">
              <h4 className="text-sm font-medium">Adicionar Assinatura</h4>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => { setSignatureTarget("professional"); setShowSignature(true); }}
                >
                  <PenTool className="h-4 w-4" />
                  Assinar como Profissional
                </Button>
                <Button
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => { setSignatureTarget("patient"); setShowSignature(true); }}
                >
                  <PenTool className="h-4 w-4" />
                  Solicitar Assinatura do Paciente
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="mt-4">
          <TimelineView entries={timeline} />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      {showPrescription && (
        <PrescricaoDialog
          open={showPrescription}
          onOpenChange={setShowPrescription}
          consultationId={consultation.id}
          patientName={consultation.patient?.full_name || ""}
          patientCpf={consultation.patient?.cpf}
          patientDob={consultation.patient?.date_of_birth}
          professionalName={consultation.professional?.name}
          professionalSpecialty={consultation.professional?.specialty}
          appointmentId={consultation.appointment_id}
        />
      )}

      {showFinalize && (
        <FinalizarConsultaDialog
          open={showFinalize}
          onOpenChange={setShowFinalize}
          consultation={consultation}
          onFinished={() => navigate("/consultas")}
        />
      )}

      <PrescriptionDetailsDialog
        open={!!selectedPrescription}
        onOpenChange={(open) => { if (!open) setSelectedPrescription(null); }}
        prescription={selectedPrescription}
      />

      <PrescriptionPreviewDialog
        open={!!previewParams}
        onOpenChange={(open) => { if (!open) setPreviewParams(null); }}
        params={previewParams}
        patientName={consultation.patient?.full_name}
      />

      <SignaturePad
        open={showSignature}
        onOpenChange={setShowSignature}
        onSave={handleSaveSignature}
        signerName={
          signatureTarget === "professional"
            ? consultation.professional?.name || ""
            : consultation.patient?.full_name || ""
        }
        signerDocument={signatureTarget === "patient" ? consultation.patient?.cpf || undefined : undefined}
        title={signatureTarget === "professional" ? "Assinatura do Profissional" : "Assinatura do Paciente"}
      />
    </div>
  );
};

export default ConsultaDetalhes;
