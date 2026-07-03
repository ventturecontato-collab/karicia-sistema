import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ImagePlus, Loader2 } from "lucide-react";
import { GALLERY_PROCEDURE_TYPES } from "@/types/gallery";
import { useCreateGalleryPhoto } from "@/hooks/useGallery";
import { useAuth } from "@/hooks/useAuth";
import FileUploader from "@/components/shared/FileUploader";
import type { UploadedFile } from "@/utils/fileUpload";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
}

export default function GalleryUploadDialog({ open, onOpenChange, patientId, patientName }: Props) {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id || "";
  const createPhoto = useCreateGalleryPhoto();

  const [beforeFile, setBeforeFile] = useState<UploadedFile | null>(null);
  const [afterFile, setAfterFile] = useState<UploadedFile | null>(null);
  const [procedureType, setProcedureType] = useState("");
  const [description, setDescription] = useState("");
  const [treatmentDate, setTreatmentDate] = useState("");
  const [daysAfter, setDaysAfter] = useState<number | "">("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [isPublic, setIsPublic] = useState(false);

  const canSubmit = beforeFile && afterFile && procedureType && consentGiven;

  const handleSubmit = () => {
    if (!beforeFile || !afterFile || !procedureType) return;

    createPhoto.mutate(
      {
        patientId,
        procedureType,
        beforeImageUrl: beforeFile.path,
        afterImageUrl: afterFile.path,
        consentGiven,
        description: description.trim() || undefined,
        isPublic,
        treatmentDate: treatmentDate || undefined,
        daysAfter: typeof daysAfter === "number" ? daysAfter : undefined,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          resetForm();
        },
      }
    );
  };

  const resetForm = () => {
    setBeforeFile(null);
    setAfterFile(null);
    setProcedureType("");
    setDescription("");
    setTreatmentDate("");
    setDaysAfter("");
    setConsentGiven(false);
    setIsPublic(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetForm(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImagePlus className="h-5 w-5" />
            Adicionar a Galeria
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Patient info */}
          <div className="p-2 bg-muted/30 rounded text-sm">
            Paciente: <span className="font-medium">{patientName}</span>
          </div>

          {/* Before photo */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Foto Antes</Label>
            {beforeFile ? (
              <div className="flex items-center gap-2 p-2 border rounded">
                <span className="text-sm truncate flex-1">{beforeFile.fileName}</span>
                <Button variant="ghost" size="sm" onClick={() => setBeforeFile(null)}>Trocar</Button>
              </div>
            ) : (
              <FileUploader
                onUpload={(files) => files[0] && setBeforeFile(files[0])}
                accept="image/jpeg,image/png,image/webp"
                maxSizeMB={10}
                maxFiles={1}
                multiple={false}
                bucketName="patient-files"
                storagePath={`${clinicId}/${patientId}/gallery/before`}
              />
            )}
          </div>

          {/* After photo */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Foto Depois</Label>
            {afterFile ? (
              <div className="flex items-center gap-2 p-2 border rounded">
                <span className="text-sm truncate flex-1">{afterFile.fileName}</span>
                <Button variant="ghost" size="sm" onClick={() => setAfterFile(null)}>Trocar</Button>
              </div>
            ) : (
              <FileUploader
                onUpload={(files) => files[0] && setAfterFile(files[0])}
                accept="image/jpeg,image/png,image/webp"
                maxSizeMB={10}
                maxFiles={1}
                multiple={false}
                bucketName="patient-files"
                storagePath={`${clinicId}/${patientId}/gallery/after`}
              />
            )}
          </div>

          {/* Procedure type */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Tipo de Procedimento</Label>
            <Select value={procedureType} onValueChange={setProcedureType}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {GALLERY_PROCEDURE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-sm">Data do tratamento</Label>
              <Input type="date" value={treatmentDate} onChange={(e) => setTreatmentDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Dias apos procedimento</Label>
              <Input
                type="number"
                value={daysAfter}
                onChange={(e) => setDaysAfter(e.target.value ? parseInt(e.target.value) : "")}
                placeholder="Ex: 30"
                min={0}
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="text-sm">Descricao (opcional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalhes do procedimento, produtos usados, etc."
              rows={2}
              className="resize-none"
            />
          </div>

          {/* Consent + public */}
          <div className="space-y-3 border-t pt-3">
            <div className="flex items-start gap-2">
              <Checkbox
                id="consent"
                checked={consentGiven}
                onCheckedChange={(v) => setConsentGiven(!!v)}
              />
              <Label htmlFor="consent" className="text-sm font-normal leading-snug cursor-pointer">
                Paciente autorizou o uso da imagem para portfolio/galeria da clinica
              </Label>
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="public"
                checked={isPublic}
                onCheckedChange={(v) => setIsPublic(!!v)}
                disabled={!consentGiven}
              />
              <Label htmlFor="public" className="text-sm font-normal leading-snug cursor-pointer">
                Visivel para todos os profissionais da clinica
              </Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || createPhoto.isPending}>
            {createPhoto.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Adicionar a Galeria
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
