import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileText, Image, Download, Trash2, Eye } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/utils/formatters";
import { toast } from "sonner";
import FileUploader from "@/components/shared/FileUploader";
import { createSignedUrl, isImageFile, type UploadedFile } from "@/utils/fileUpload";

const EXAM_TYPES = ["Sangue", "Imagem", "Laboratório", "Cardiologia", "Oftalmologia", "Outro"];

const ExamesTab = ({ patient }: { patient: PatientRow }) => {
  const qc = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("todos");
  const [formData, setFormData] = useState({
    exam_type: "",
    exam_date: new Date().toISOString().slice(0, 10),
    requesting_doctor: "",
    observations: "",
  });

  const { data: exams = [] } = useQuery({
    queryKey: ["patient_exams", patient.id, typeFilter],
    queryFn: async () => {
      let query = supabase
        .from("patient_exams")
        .select("*")
        .eq("patient_id", patient.id)
        .order("exam_date", { ascending: false });
      if (typeFilter !== "todos") query = query.eq("exam_type", typeFilter);
      const { data } = await query;
      return data || [];
    },
  });

  const handleUploadComplete = async (files: UploadedFile[]) => {
    try {
      for (const file of files) {
        await supabase.from("patient_exams").insert({
          patient_id: patient.id,
          clinic_id: patient.clinic_id,
          exam_type: formData.exam_type,
          exam_date: formData.exam_date,
          requesting_doctor: formData.requesting_doctor || null,
          observations: formData.observations || null,
          file_url: file.path,
          file_name: file.fileName,
          file_size: file.fileSize,
        });
      }
      qc.invalidateQueries({ queryKey: ["patient_exams"] });
      setUploadOpen(false);
      setFormData({
        exam_type: "",
        exam_date: new Date().toISOString().slice(0, 10),
        requesting_doctor: "",
        observations: "",
      });
      toast.success("Exame(s) enviado(s) com sucesso!");
    } catch {
      toast.error("Erro ao salvar registro do exame");
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (exam: any) => {
      // Delete file from storage
      if (exam.file_url) {
        await supabase.storage.from("patient-files").remove([exam.file_url]);
      }
      const { error } = await supabase.from("patient_exams").delete().eq("id", exam.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient_exams"] });
      toast.success("Exame removido!");
    },
  });

  const handleView = async (exam: any) => {
    if (!exam.file_url) return;
    try {
      const url = await createSignedUrl("patient-files", exam.file_url, 3600);
      setViewUrl(url);
    } catch {
      toast.error("Erro ao gerar URL de visualização");
    }
  };

  const handleDownload = async (exam: any) => {
    if (!exam.file_url) return;
    try {
      const url = await createSignedUrl("patient-files", exam.file_url, 300);
      window.open(url, "_blank");
    } catch {
      toast.error("Erro ao gerar URL de download");
    }
  };

  const isImg = (name: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(name);

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-display font-semibold">Exames</h3>
        <div className="flex gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os tipos</SelectItem>
              {EXAM_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setUploadOpen(true)} className="gap-1.5">
            <Upload className="h-3.5 w-3.5" /> Upload
          </Button>
        </div>
      </div>

      {exams.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <FileText className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhum exame cadastrado.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam: any) => (
            <Card key={exam.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  {isImg(exam.file_name || "") ? (
                    <Image className="h-4 w-4 text-info" />
                  ) : (
                    <FileText className="h-4 w-4 text-warning" />
                  )}
                  <span className="text-sm font-medium truncate flex-1">
                    {exam.file_name || "Sem arquivo"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">{exam.exam_type}</Badge>
                  <span className="text-xs text-muted-foreground">{formatDate(exam.exam_date)}</span>
                </div>
                {exam.requesting_doctor && (
                  <p className="text-xs text-muted-foreground">Dr(a). {exam.requesting_doctor}</p>
                )}
                <div className="flex gap-1.5 pt-1">
                  {exam.file_url && (
                    <>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleView(exam)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDownload(exam)}>
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => deleteMutation.mutate(exam)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Upload de Exame</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Tipo de exame *</Label>
                <Select value={formData.exam_type} onValueChange={(v) => setFormData((p) => ({ ...p, exam_type: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    {EXAM_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Data do exame *</Label>
                <Input
                  type="date"
                  value={formData.exam_date}
                  onChange={(e) => setFormData((p) => ({ ...p, exam_date: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Médico solicitante</Label>
                <Input
                  value={formData.requesting_doctor}
                  onChange={(e) => setFormData((p) => ({ ...p, requesting_doctor: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Observações</Label>
                <Textarea
                  value={formData.observations}
                  onChange={(e) => setFormData((p) => ({ ...p, observations: e.target.value }))}
                />
              </div>
            </div>

            <FileUploader
              onUpload={handleUploadComplete}
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              maxSizeMB={10}
              maxFiles={10}
              bucketName="patient-files"
              storagePath={`${patient.clinic_id}/${patient.id}/exames`}
              multiple
              disabled={!formData.exam_type}
            />

            {!formData.exam_type && (
              <p className="text-xs text-muted-foreground text-center">
                Selecione o tipo de exame antes de enviar arquivos.
              </p>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setUploadOpen(false)}>Fechar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={!!viewUrl} onOpenChange={() => setViewUrl(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader><DialogTitle>Visualizar Exame</DialogTitle></DialogHeader>
          {viewUrl && (
            isImg(viewUrl) ? (
              <img src={viewUrl} alt="Exame" className="max-w-full max-h-[70vh] object-contain mx-auto rounded" />
            ) : (
              <iframe src={viewUrl} className="w-full h-[70vh] rounded" />
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExamesTab;
