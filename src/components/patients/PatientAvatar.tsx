import { useRef, useState, useEffect } from "react";
import { Camera, X, Loader2 } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getInitials, getAvatarColor } from "@/utils/formatters";
import { compressImage, uploadToStorage, createSignedUrl } from "@/utils/fileUpload";
import { useUpdatePatient } from "@/hooks/usePatients";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PatientAvatarProps {
  patientId: string;
  clinicId: string;
  photoUrl: string | null;
  fullName: string;
  size?: "sm" | "md" | "lg" | "xl";
  editable?: boolean;
}

const sizeClasses = {
  sm: "h-11 w-11 text-sm",
  md: "h-16 w-16 text-xl",
  lg: "h-24 w-24 text-2xl",
  xl: "h-28 w-28 text-3xl",
};

const PatientAvatar = ({ patientId, clinicId, photoUrl, fullName, size = "md", editable = false }: PatientAvatarProps) => {
  const [loading, setLoading] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const updatePatient = useUpdatePatient();
  const initials = getInitials(fullName);
  const colorClass = getAvatarColor(fullName);

  useEffect(() => {
    if (photoUrl) {
      createSignedUrl("patient-files", photoUrl, 3600)
        .then(setSignedUrl)
        .catch(() => setSignedUrl(null));
    } else {
      setSignedUrl(null);
    }
  }, [photoUrl]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 5MB");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Formato não suportado. Use JPEG, PNG ou WebP.");
      return;
    }

    setLoading(true);
    try {
      const compressed = await compressImage(file, 800, 0.85);
      const path = `${clinicId}/${patientId}/avatar.jpg`;

      // Delete existing file first (upsert not used in uploadToStorage)
      await supabase.storage.from("patient-files").remove([path]);

      await uploadToStorage("patient-files", path, compressed, "image/jpeg");
      const url = await createSignedUrl("patient-files", path, 3600);

      await updatePatient.mutateAsync({ id: patientId, photo_url: path } as any);
      setSignedUrl(url);
      toast.success("Foto atualizada!");
    } catch (err: any) {
      toast.error(`Erro ao enviar foto: ${err.message}`);
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!photoUrl) return;
    setLoading(true);
    try {
      await supabase.storage.from("patient-files").remove([photoUrl]);
      await updatePatient.mutateAsync({ id: patientId, photo_url: null } as any);
      setSignedUrl(null);
      toast.success("Foto removida!");
    } catch (err: any) {
      toast.error(`Erro ao remover foto: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn("relative group shrink-0", editable && "cursor-pointer")}
      onClick={() => editable && !loading && inputRef.current?.click()}
    >
      <Avatar className={cn(sizeClasses[size], "font-bold")}>
        {signedUrl && <AvatarImage src={signedUrl} alt={fullName} className="object-cover" />}
        <AvatarFallback className={cn(colorClass, "text-primary-foreground font-bold")}>
          {initials}
        </AvatarFallback>
      </Avatar>

      {editable && !loading && (
        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
          <Camera className="h-5 w-5 text-white" />
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
          <Loader2 className="h-5 w-5 text-white animate-spin" />
        </div>
      )}

      {editable && signedUrl && !loading && (
        <button
          onClick={handleRemove}
          className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
        >
          <X className="h-3 w-3" />
        </button>
      )}

      {editable && (
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileSelect}
        />
      )}
    </div>
  );
};

export default PatientAvatar;
