import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, Clock, FileText, Keyboard } from "lucide-react";
import { toast } from "sonner";
import { useConsultation, useUpdateConsultationClinical, CONSULTATION_STATUS_CONFIG } from "@/hooks/useConsultations";
import AnamneseForm from "@/components/consultas/AnamneseForm";
import ExameFisicoForm from "@/components/consultas/ExameFisicoForm";
import DiagnosticoForm from "@/components/consultas/DiagnosticoForm";
import CondutaForm from "@/components/consultas/CondutaForm";
import PrescricaoDialog from "@/components/consultas/PrescricaoDialog";
import FinalizarConsultaDialog from "@/components/consultas/FinalizarConsultaDialog";
import PatientSummaryCard from "@/components/consultas/PatientSummaryCard";

const TABS = ["anamnese", "exame", "diagnostico", "conduta", "prescricao"] as const;
const TAB_LABELS: Record<string, string> = {
  anamnese: "Anamnese",
  exame: "Exame Físico",
  diagnostico: "Diagnóstico",
  conduta: "Conduta",
  prescricao: "Prescrição",
};

const Atendimento = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: consultation, isLoading, isError, refetch } = useConsultation(id);
  const updateClinical = useUpdateConsultationClinical();

  const [activeTab, setActiveTab] = useState<string>("anamnese");
  const [showPrescription, setShowPrescription] = useState(false);
  const [showFinalize, setShowFinalize] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Timer
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!consultation?.started_at) return;
    const startMs = new Date(consultation.started_at).getTime();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startMs) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [consultation?.started_at]);

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  // Clinical data state
  const [clinicalData, setClinicalData] = useState<Record<string, any>>({});
  const dataInitialized = useRef(false);

  useEffect(() => {
    if (consultation && !dataInitialized.current) {
      setClinicalData({
        chief_complaint: consultation.chief_complaint || "",
        history_current_disease: consultation.history_current_disease || "",
        past_history: consultation.past_history || "",
        current_medications: consultation.current_medications || "",
        allergies: consultation.allergies || "",
        physical_exam: consultation.physical_exam || {},
        physical_exam_general: consultation.physical_exam_general || "",
        physical_exam_specific: consultation.physical_exam_specific || "",
        diagnoses: consultation.diagnoses || [],
        conduct: consultation.conduct || "",
        patient_orientations: consultation.patient_orientations || "",
        return_needed: consultation.return_needed || false,
        return_date: consultation.return_date || null,
        exams_requested: consultation.exams_requested || false,
        exam_requests: consultation.exam_requests || "",
      });
      dataInitialized.current = true;
    }
  }, [consultation]);

  const updateField = useCallback((field: string, value: any) => {
    setClinicalData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const updateVitalSign = useCallback((field: string, value: string) => {
    setClinicalData((prev) => ({
      ...prev,
      physical_exam: { ...(prev.physical_exam || {}), [field]: value },
    }));
  }, []);

  // Auto-save every 30s
  const saveTimeoutRef = useRef<any>(null);
  useEffect(() => {
    if (!id || !dataInitialized.current) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      setSaving(true);
      try {
        await updateClinical.mutateAsync({ id, ...clinicalData });
        setLastSaved(new Date());
      } catch (err) {
        console.error("[Atendimento] Auto-save failed:", err);
        toast.error("Erro ao salvar automaticamente. Tente salvar manualmente.");
      }
      setSaving(false);
    }, 30000);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [clinicalData, id]);

  const handleManualSave = async () => {
    if (!id) return;
    setSaving(true);
    try {
      await updateClinical.mutateAsync({ id, ...clinicalData });
      setLastSaved(new Date());
    } catch (err) {
      console.error("[Atendimento] Manual save failed:", err);
      toast.error("Erro ao salvar dados clínicos.");
    }
    setSaving(false);
  };

  // Progress
  const completedSteps = [
    !!clinicalData.chief_complaint,
    !!(clinicalData.physical_exam?.fc || clinicalData.physical_exam_general),
    (clinicalData.diagnoses?.length || 0) > 0,
    !!clinicalData.conduct,
    false, // prescription is external
  ].filter(Boolean).length;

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

  const tabIndex = TABS.indexOf(activeTab as any);

  return (
    <div className="flex h-[calc(100dvh-80px)] animate-fade-in">
      {/* Left sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r bg-card p-4 overflow-y-auto">
        <Button variant="ghost" size="sm" className="mb-4 justify-start gap-1.5 text-muted-foreground" onClick={() => navigate(`/consultas/${id}`)}>
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>

        {consultation.patient && (
          <PatientSummaryCard patient={consultation.patient} reason={consultation.chief_complaint} />
        )}

        <div className="mt-6 space-y-3 border-t pt-4">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="font-mono text-lg font-bold text-foreground">{formatTime(elapsed)}</span>
          </div>

          <Badge className={`${CONSULTATION_STATUS_CONFIG[consultation.status]?.bgClass || ""} border-0`}>
            {CONSULTATION_STATUS_CONFIG[consultation.status]?.label || consultation.status}
          </Badge>

          {/* Progress */}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Progresso: {completedSteps}/5</p>
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className={`h-1.5 flex-1 rounded-full ${i < completedSteps ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
          </div>

          {/* Save indicator */}
          <div className="text-xs text-muted-foreground">
            {saving ? "Salvando..." : lastSaved ? `Salvo às ${lastSaved.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </div>

          {/* Shortcuts */}
          <div className="space-y-1.5 pt-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Atalhos</p>
            <button className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowPrescription(true)}>
              <Keyboard className="h-3 w-3" />
              Prescrição
            </button>
            <button className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowFinalize(true)}>
              <Keyboard className="h-3 w-3" />
              Finalizar
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <div className="flex items-center justify-between border-b p-3 lg:hidden">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/consultas/${id}`)}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            Voltar
          </Button>
          <span className="font-mono text-sm font-bold">{formatTime(elapsed)}</span>
        </div>

        {/* Tabs */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <ScrollableTabs className="mb-4">
              <TabsList className="inline-flex w-auto min-w-full">
                {TABS.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>{TAB_LABELS[tab]}</TabsTrigger>
                ))}
              </TabsList>
            </ScrollableTabs>

            <TabsContent value="anamnese">
              <AnamneseForm
                data={{
                  chief_complaint: clinicalData.chief_complaint || "",
                  history_current_disease: clinicalData.history_current_disease || "",
                  past_history: clinicalData.past_history || "",
                  current_medications: clinicalData.current_medications || "",
                  allergies: clinicalData.allergies || "",
                }}
                onChange={updateField}
              />
            </TabsContent>

            <TabsContent value="exame">
              <ExameFisicoForm
                vitalSigns={clinicalData.physical_exam || {}}
                examGeneral={clinicalData.physical_exam_general || ""}
                examSpecific={clinicalData.physical_exam_specific || ""}
                onVitalSignChange={updateVitalSign}
                onExamGeneralChange={(v) => updateField("physical_exam_general", v)}
                onExamSpecificChange={(v) => updateField("physical_exam_specific", v)}
              />
            </TabsContent>

            <TabsContent value="diagnostico">
              <DiagnosticoForm
                diagnoses={clinicalData.diagnoses || []}
                onChange={(d) => updateField("diagnoses", d)}
              />
            </TabsContent>

            <TabsContent value="conduta">
              <CondutaForm
                conduct={clinicalData.conduct || ""}
                orientations={clinicalData.patient_orientations || ""}
                returnNeeded={clinicalData.return_needed || false}
                returnDate={clinicalData.return_date}
                examsRequested={clinicalData.exams_requested || false}
                examRequests={clinicalData.exam_requests || ""}
                onChange={updateField}
              />
            </TabsContent>

            <TabsContent value="prescricao">
              <div className="flex flex-col items-center justify-center py-12 space-y-4">
                <FileText className="h-12 w-12 text-muted-foreground/30" />
                <p className="text-muted-foreground">Clique abaixo para criar uma prescrição</p>
                <Button className="gap-1.5" onClick={() => setShowPrescription(true)}>
                  <FileText className="h-4 w-4" />
                  Nova Prescrição
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between border-t bg-card p-3">
          <div className="flex gap-2">
            {tabIndex > 0 && (
              <Button variant="outline" size="sm" onClick={() => setActiveTab(TABS[tabIndex - 1])}>
                ← Anterior
              </Button>
            )}
            {tabIndex < TABS.length - 1 && (
              <Button variant="outline" size="sm" onClick={() => setActiveTab(TABS[tabIndex + 1])}>
                Próximo →
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={handleManualSave} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setShowFinalize(true)}>
              <Check className="h-4 w-4" />
              Finalizar Consulta
            </Button>
          </div>
        </div>
      </main>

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
    </div>
  );
};

export default Atendimento;
