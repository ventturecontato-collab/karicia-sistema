import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GripVertical, Download, Trash2, ShieldCheck, ShieldOff } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useDeleteGalleryPhoto } from "@/hooks/useGallery";
import type { GalleryPhoto } from "@/types/gallery";

interface Props {
  photo: GalleryPhoto | null;
  onClose: () => void;
}

export default function GalleryPhotoViewer({ photo, onClose }: Props) {
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const deleteMutation = useDeleteGalleryPhoto();

  useEffect(() => {
    if (!photo) return;
    let mounted = true;
    setBeforeUrl(null);
    setAfterUrl(null);
    setSliderPos(50);
    const loadUrls = async () => {
      try {
        const [before, after] = await Promise.all([
          supabase.storage.from("patient-files").createSignedUrl(photo.before_image_url, 3600),
          supabase.storage.from("patient-files").createSignedUrl(photo.after_image_url, 3600),
        ]);
        if (!mounted) return;
        if (before.data?.signedUrl) setBeforeUrl(before.data.signedUrl);
        if (after.data?.signedUrl) setAfterUrl(after.data.signedUrl);
      } catch (err) {
        console.error("[GalleryPhotoViewer] Failed to load images:", err);
      }
    };
    loadUrls();
    return () => { mounted = false; };
  }, [photo]);

  const updateSlider = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSliderPos(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      updateSlider("touches" in e ? e.touches[0].clientX : e.clientX);
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [isDragging]);

  if (!photo) return null;

  const handleDownload = (url: string | null, suffix: string) => {
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `galeria-${photo.id.slice(0, 8)}-${suffix}.jpg`;
    link.click();
  };

  return (
    <Dialog open={!!photo} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Badge variant="secondary">{photo.procedure_type}</Badge>
            {photo.consent_given ? (
              <Badge variant="outline" className="gap-1 text-green-600"><ShieldCheck className="h-3 w-3" /> Consentido</Badge>
            ) : (
              <Badge variant="outline" className="gap-1 text-muted-foreground"><ShieldOff className="h-3 w-3" /> Sem consentimento</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Before/After Slider */}
        {beforeUrl && afterUrl && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Antes</span>
              <span>Depois</span>
            </div>
            <div
              ref={containerRef}
              className="relative overflow-hidden rounded-lg border cursor-col-resize select-none"
              onMouseDown={(e) => { setIsDragging(true); updateSlider(e.clientX); }}
              onTouchStart={(e) => { setIsDragging(true); updateSlider(e.touches[0].clientX); }}
            >
              <img src={afterUrl} alt="Depois" className="w-full block" draggable={false} />
              <div className="absolute inset-0 overflow-hidden" style={{ width: `${sliderPos}%` }}>
                <img src={beforeUrl} alt="Antes" className="block absolute inset-0 w-full h-full object-cover" draggable={false} />
              </div>
              <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg" style={{ left: `${sliderPos}%`, transform: "translateX(-50%)" }}>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center">
                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Description */}
        {photo.description && (
          <p className="text-sm">{photo.description}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap gap-1">
          {photo.tags?.map((tag) => (
            <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
          ))}
          {photo.treatment_date && (
            <Badge variant="outline" className="text-[10px]">
              Tratamento: {new Date(photo.treatment_date).toLocaleDateString("pt-BR")}
            </Badge>
          )}
          {photo.days_after != null && (
            <Badge variant="outline" className="text-[10px]">{photo.days_after} dias apos</Badge>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" className="gap-1" onClick={() => handleDownload(beforeUrl, "antes")}>
            <Download className="h-3.5 w-3.5" /> Antes
          </Button>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => handleDownload(afterUrl, "depois")}>
            <Download className="h-3.5 w-3.5" /> Depois
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover foto da galeria?</AlertDialogTitle>
                <AlertDialogDescription>As imagens serao removidas permanentemente.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => {
                  deleteMutation.mutate(
                    { id: photo.id, patientId: photo.patient_id, beforeImageUrl: photo.before_image_url, afterImageUrl: photo.after_image_url },
                    { onSuccess: onClose }
                  );
                }}>
                  Remover
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </DialogContent>
    </Dialog>
  );
}
