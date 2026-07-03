import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Download, Trash2, FileText, Image } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";

interface Attachment {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
  file_type: string | null;
  created_at: string;
}

interface AttachmentsSectionProps {
  consultationId: string;
  attachments: Attachment[];
}

const AttachmentsSection = ({ consultationId, attachments }: AttachmentsSectionProps) => {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.clinic_id) return;

    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${profile.clinic_id}/${consultationId}/${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("patient-files")
        .upload(path, file);
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage.from("patient-files").getPublicUrl(path);

      await (supabase.from("consultation_attachments" as any) as any).insert({
        consultation_id: consultationId,
        clinic_id: profile.clinic_id,
        file_name: file.name,
        file_url: urlData.publicUrl,
        file_size: file.size,
        file_type: file.type,
        uploaded_by: null,
      });

      qc.invalidateQueries({ queryKey: ["consultation-attachments"] });
      toast.success("Arquivo enviado!");
    } catch (err: any) {
      toast.error(`Erro no upload: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await (supabase.from("consultation_attachments" as any) as any).delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["consultation-attachments"] });
    toast.success("Arquivo removido");
  };

  const getIcon = (type: string | null) => {
    if (type?.startsWith("image/")) return <Image className="h-5 w-5 text-primary" />;
    return <FileText className="h-5 w-5 text-muted-foreground" />;
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Anexos</h3>
        <Button variant="outline" size="sm" className="gap-1.5 relative" disabled={uploading}>
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Enviando..." : "Upload"}
          <input
            type="file"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={handleUpload}
            disabled={uploading}
          />
        </Button>
      </div>

      {attachments.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhum anexo</p>
      ) : (
        <div className="space-y-2">
          {attachments.map((a) => (
            <div key={a.id} className="flex items-center gap-3 rounded-lg border p-3">
              {getIcon(a.file_type)}
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium">{a.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {format(parseISO(a.created_at), "dd/MM/yyyy")}
                  {a.file_size ? ` • ${formatSize(a.file_size)}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                <a href={a.file_url} target="_blank" rel="noopener" download>
                  <Download className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(a.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AttachmentsSection;
