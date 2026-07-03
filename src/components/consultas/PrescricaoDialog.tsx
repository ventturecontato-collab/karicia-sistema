import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Save, Download, FileText, Edit3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDebounce } from "@/hooks/useDebounce";
import { generatePrescriptionPdf, type PrescriptionPdfParams } from "@/utils/prescriptionPdf";
import PrescriptionEditor, { emptyMed, type Medication } from "./PrescriptionEditor";
import PrescriptionLivePreview from "./PrescriptionLivePreview";

interface ClinicData {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  cnpj: string | null;
}

interface PrescricaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultationId: string;
  patientName: string;
  patientDob?: string | null;
  patientCpf?: string | null;
  professionalName?: string;
  professionalSpecialty?: string | null;
  appointmentId?: string;
}

const PrescricaoDialog = ({
  open,
  onOpenChange,
  consultationId,
  patientName,
  patientDob,
  patientCpf,
  professionalName,
  professionalSpecialty,
  appointmentId,
}: PrescricaoDialogProps) => {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const [medications, setMedications] = useState<Medication[]>([emptyMed()]);
  const [generalNotes, setGeneralNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [clinic, setClinic] = useState<ClinicData | null>(null);

  // Debounced data for preview
  const debouncedMeds = useDebounce(medications, 500);
  const debouncedNotes = useDebounce(generalNotes, 500);

  // Fetch clinic data
  useEffect(() => {
    if (!open || !profile?.clinic_id) return;
    supabase
      .from("clinics")
      .select("name, address, phone, email, cnpj")
      .eq("id", profile.clinic_id)
      .single()
      .then(({ data }) => {
        if (data) setClinic(data as ClinicData);
      });
  }, [open, profile?.clinic_id]);

  const buildPdfParams = (): PrescriptionPdfParams => ({
    clinic: clinic ? { name: clinic.name, address: clinic.address, phone: clinic.phone, email: clinic.email, cnpj: clinic.cnpj } : null,
    professional: professionalName ? { name: professionalName, specialty: professionalSpecialty } : null,
    patient: { name: patientName, cpf: patientCpf, dob: patientDob },
    medications: medications.filter((m) => m.name),
    generalNotes: generalNotes || null,
  });

  const handleDownloadPdf = () => {
    const params = buildPdfParams();
    if (params.medications.length === 0) {
      toast.error("Adicione pelo menos um medicamento");
      return;
    }
    const doc = generatePrescriptionPdf(params);
    const name = patientName.replace(/\s+/g, "_");
    doc.save(`prescricao_${name}_${new Date().toISOString().split("T")[0]}.pdf`);
    toast.success("PDF gerado com sucesso!");
  };

  const handleSave = async () => {
    if (medications.every((m) => !m.name)) {
      toast.error("Adicione pelo menos um medicamento");
      return;
    }
    setSaving(true);
    try {
      const clinicId = profile?.clinic_id;
      if (!clinicId) throw new Error("Clínica não encontrada");

      const { data: consultation } = await (supabase.from("consultations") as any)
        .select("patient_id")
        .eq("id", consultationId)
        .single();

      const prescriptionData = {
        clinic_id: clinicId,
        patient_id: consultation?.patient_id,
        appointment_id: appointmentId || null,
        consultation_id: consultationId,
        professional_id: user?.id || null,
        medications: medications.filter((m) => m.name),
        general_notes: generalNotes || null,
        status: "finalizada",
      } as any;

      const { error } = await supabase.from("prescriptions").insert(prescriptionData);
      if (error) throw error;

      await supabase.from("consultation_timeline" as any).insert({
        consultation_id: consultationId,
        clinic_id: clinicId,
        event_type: "prescricao",
        description: `Prescrição gerada com ${medications.filter((m) => m.name).length} medicamento(s)`,
        created_by: user?.id || null,
      } as any);

      qc.invalidateQueries({ queryKey: ["consultation"] });
      qc.invalidateQueries({ queryKey: ["consultations"] });
      qc.invalidateQueries({ queryKey: ["prescriptions"] });
      qc.invalidateQueries({ queryKey: ["prescriptions", "consultation", consultationId] });
      toast.success("✓ Prescrição salva com sucesso!");
      onOpenChange(false);
      setMedications([emptyMed()]);
      setGeneralNotes("");
    } catch (err: any) {
      toast.error(`Erro: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const previewProps = {
    medications: debouncedMeds,
    generalNotes: debouncedNotes,
    patientName,
    patientDob,
    patientCpf,
    professionalName,
    professionalSpecialty,
    clinicName: clinic?.name,
    clinicAddress: clinic?.address,
    clinicPhone: clinic?.phone,
    clinicEmail: clinic?.email,
    clinicCnpj: clinic?.cnpj,
    onDownload: handleDownloadPdf,
  };

  const editorProps = {
    medications,
    setMedications,
    generalNotes,
    setGeneralNotes,
    patientName,
    patientCpf,
    professionalName,
    professionalSpecialty,
    clinicName: clinic?.name,
    clinicCnpj: clinic?.cnpj,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={isMobile ? "max-w-full h-[95vh] flex flex-col p-0 gap-0" : "max-w-7xl h-[90vh] flex flex-col p-0 gap-0"}>
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle>Nova Prescrição Médica</DialogTitle>
        </DialogHeader>

        {isMobile ? (
          <Tabs defaultValue="editor" className="flex-1 flex flex-col min-h-0">
            <TabsList className="mx-4 mt-2 shrink-0">
              <TabsTrigger value="editor" className="gap-1.5">
                <Edit3 className="h-3.5 w-3.5" /> Editor
              </TabsTrigger>
              <TabsTrigger value="preview" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Preview
              </TabsTrigger>
            </TabsList>
            <TabsContent value="editor" className="flex-1 min-h-0 px-4 mt-0">
              <PrescriptionEditor {...editorProps} />
            </TabsContent>
            <TabsContent value="preview" className="flex-1 min-h-0 mt-0">
              <PrescriptionLivePreview {...previewProps} />
            </TabsContent>
          </Tabs>
        ) : (
          <div className="flex flex-1 min-h-0">
            <div className="w-3/5 p-4 border-r">
              <PrescriptionEditor {...editorProps} />
            </div>
            <div className="w-2/5">
              <PrescriptionLivePreview {...previewProps} />
            </div>
          </div>
        )}

        <DialogFooter className="px-6 py-3 border-t shrink-0 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="gap-1.5" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" /> Salvar Prescrição
          </Button>
          <Button variant="secondary" className="gap-1.5" onClick={handleDownloadPdf}>
            <Download className="h-4 w-4" /> Gerar PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PrescricaoDialog;
