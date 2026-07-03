import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pill, Loader2, Copy, Download, Eye, User, Clock, FileDown } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import PrescriptionDetailsDialog from "@/components/consultas/PrescriptionDetailsDialog";
import PrescriptionPreviewDialog from "@/components/consultas/PrescriptionPreviewDialog";
import { downloadPrescriptionPdf } from "@/utils/prescriptionPdf";
import type { PrescriptionPdfParams } from "@/utils/prescriptionPdf";

interface Medication {
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
}

const emptyMed = (): Medication => ({ name: "", dosage: "", route: "Oral", frequency: "", duration: "" });

const PrescricoesTab = ({ patient }: { patient: PatientRow }) => {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [medications, setMedications] = useState<Medication[]>([emptyMed()]);
  const [generalNotes, setGeneralNotes] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);
  const [previewParams, setPreviewParams] = useState<PrescriptionPdfParams | null>(null);

  const { data: prescriptions = [] } = useQuery({
    queryKey: ["prescriptions", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*, professionals(name, specialty)")
        .eq("patient_id", patient.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!user || !patient.clinic_id) return;
      const { error } = await supabase.from("prescriptions").insert({
        patient_id: patient.id,
        clinic_id: patient.clinic_id,
        professional_id: user.id,
        medications: JSON.parse(JSON.stringify(medications.filter((m) => m.name.trim()))),
        general_notes: generalNotes || null,
        status: "gerada",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["prescriptions"] });
      setFormOpen(false);
      setMedications([emptyMed()]);
      setGeneralNotes("");
      toast.success("Prescrição criada!");
    },
    onError: () => toast.error("Erro ao criar prescrição"),
  });

  const addMed = () => setMedications((p) => [...p, emptyMed()]);
  const updateMed = (i: number, field: keyof Medication, value: string) => {
    setMedications((p) => p.map((m, idx) => idx === i ? { ...m, [field]: value } : m));
  };
  const removeMed = (i: number) => setMedications((p) => p.filter((_, idx) => idx !== i));

  const duplicatePrescription = (presc: any) => {
    const meds = (presc.medications as Medication[]) || [];
    setMedications(meds.length ? meds : [emptyMed()]);
    setGeneralNotes(presc.general_notes || "");
    setFormOpen(true);
  };

  const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
    finalizada: { label: "Finalizada", variant: "default" },
    gerada: { label: "Gerada", variant: "default" },
    rascunho: { label: "Rascunho", variant: "secondary" },
  };

  return (
    <div className="space-y-4 pt-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold">Prescrições</h3>
        <Button size="sm" onClick={() => { setMedications([emptyMed()]); setGeneralNotes(""); setFormOpen(true); }} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Nova Prescrição
        </Button>
      </div>

      {prescriptions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <Pill className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhuma prescrição registrada.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {prescriptions.map((p: any) => {
            const meds = (p.medications as Medication[]) || [];
            const createdAt = new Date(p.created_at);
            const profName = p.professionals?.name;
            const profSpecialty = p.professionals?.specialty;
            const st = statusConfig[p.status] || statusConfig.rascunho;

            return (
              <Card key={p.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-2">
                  {/* Header: date/time + status */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      {createdAt.toLocaleDateString("pt-BR")} às{" "}
                      {createdAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                    <Badge variant={st.variant} className="text-xs">{st.label}</Badge>
                  </div>

                  {/* Professional */}
                  {profName && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <User className="h-3 w-3" />
                      {profName}
                      {profSpecialty && <span>• {profSpecialty}</span>}
                    </div>
                  )}

                  {/* Meds summary */}
                  <p className="text-xs text-muted-foreground">{meds.length} medicamento{meds.length !== 1 ? "s" : ""}</p>
                  {meds.slice(0, 2).map((m, i) => (
                    <p key={i} className="text-xs">• {m.name} {m.dosage && `- ${m.dosage}`}</p>
                  ))}
                  {meds.length > 2 && <p className="text-xs text-muted-foreground">+{meds.length - 2} mais</p>}

                  {/* Actions */}
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={() => { setSelectedPrescription(p); setDetailsOpen(true); }}
                    >
                      <Eye className="h-3 w-3" /> Detalhes
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => duplicatePrescription(p)}>
                      <Copy className="h-3 w-3" /> Duplicar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={async () => {
                        const { data: clinicData, error: clinicErr } = await supabase
                          .from("clinics")
                          .select("name, address, phone, email, cnpj")
                          .eq("id", patient.clinic_id)
                          .single();
                        if (clinicErr) { console.error("Failed to fetch clinic:", clinicErr.message); return; }
                        setPreviewParams({
                          clinic: clinicData,
                          professional: profName ? { name: profName, specialty: profSpecialty } : null,
                          patient: { name: patient.full_name, cpf: patient.cpf, dob: patient.date_of_birth },
                          medications: meds,
                          generalNotes: p.general_notes,
                        });
                      }}
                    >
                      <Eye className="h-3 w-3" /> Visualizar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={async () => {
                        const { data: clinicData, error: clinicErr2 } = await supabase
                          .from("clinics")
                          .select("name, address, phone, email, cnpj")
                          .eq("id", patient.clinic_id)
                          .single();
                        if (clinicErr2) { console.error("Failed to fetch clinic:", clinicErr2.message); return; }
                        downloadPrescriptionPdf(
                          {
                            clinic: clinicData,
                            professional: profName ? { name: profName, specialty: profSpecialty } : null,
                            patient: { name: patient.full_name, cpf: patient.cpf, dob: patient.date_of_birth },
                            medications: meds,
                            generalNotes: p.general_notes,
                          },
                          patient.full_name
                        );
                        toast.success("PDF gerado com sucesso!");
                      }}
                    >
                      <FileDown className="h-3 w-3" /> Gerar PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Prescription Details Dialog */}
      <PrescriptionDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        prescription={selectedPrescription}
        onDuplicate={duplicatePrescription}
      />

      <PrescriptionPreviewDialog
        open={!!previewParams}
        onOpenChange={(open) => { if (!open) setPreviewParams(null); }}
        params={previewParams}
        patientName={patient.full_name}
      />

      {/* New Prescription Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-display">Nova Prescrição</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="rounded-md bg-muted/50 p-3 text-sm space-y-1">
              <p><strong>Paciente:</strong> {patient.full_name}</p>
              <p><strong>Profissional:</strong> {profile?.full_name}</p>
              <p><strong>Data:</strong> {new Date().toLocaleDateString("pt-BR")}</p>
            </div>

            <div>
              <Label className="font-semibold">Medicamentos</Label>
              <div className="space-y-3 mt-2">
                {medications.map((med, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-5 items-end rounded-md border p-3">
                    <div><Label className="text-xs">Medicamento</Label><Input value={med.name} onChange={(e) => updateMed(i, "name", e.target.value)} placeholder="Nome" /></div>
                    <div><Label className="text-xs">Dosagem</Label><Input value={med.dosage} onChange={(e) => updateMed(i, "dosage", e.target.value)} placeholder="Ex: 500mg" /></div>
                    <div><Label className="text-xs">Via</Label><Input value={med.route} onChange={(e) => updateMed(i, "route", e.target.value)} /></div>
                    <div><Label className="text-xs">Frequência</Label><Input value={med.frequency} onChange={(e) => updateMed(i, "frequency", e.target.value)} placeholder="Ex: 8/8h" /></div>
                    <div className="flex items-end gap-1">
                      <div className="flex-1"><Label className="text-xs">Duração</Label><Input value={med.duration} onChange={(e) => updateMed(i, "duration", e.target.value)} placeholder="Ex: 7 dias" /></div>
                      {medications.length > 1 && <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive shrink-0" onClick={() => removeMed(i)}>×</Button>}
                    </div>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={addMed} className="mt-2 gap-1"><Plus className="h-3.5 w-3.5" /> Adicionar Medicamento</Button>
            </div>

            <div>
              <Label>Orientações Gerais</Label>
              <Textarea value={generalNotes} onChange={(e) => setGeneralNotes(e.target.value)} placeholder="Orientações adicionais..." className="mt-1" />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !medications.some((m) => m.name.trim())}>
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Prescrição
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PrescricoesTab;
