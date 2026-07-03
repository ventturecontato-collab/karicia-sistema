import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Images, Plus } from "lucide-react";
import { usePatientGalleryPhotos } from "@/hooks/useGallery";
import type { GalleryPhoto } from "@/types/gallery";
import GalleryPhotoCard from "./GalleryPhotoCard";
import GalleryPhotoViewer from "./GalleryPhotoViewer";
import GalleryUploadDialog from "./GalleryUploadDialog";

interface Props {
  patientId: string;
  patientName: string;
}

export default function PatientGallerySection({ patientId, patientName }: Props) {
  const { data: photos = [], isLoading } = usePatientGalleryPhotos(patientId);
  const [viewingPhoto, setViewingPhoto] = useState<GalleryPhoto | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Images className="h-4 w-4" />
              Galeria Antes/Depois
            </CardTitle>
            <Button size="sm" className="gap-1" onClick={() => setUploadOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Adicionar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-lg" />
              ))}
            </div>
          ) : photos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Images className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Nenhuma foto na galeria deste paciente.</p>
              <Button variant="link" size="sm" onClick={() => setUploadOpen(true)}>
                Adicionar primeira foto
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {photos.map((photo) => (
                <GalleryPhotoCard
                  key={photo.id}
                  photo={photo}
                  onClick={() => setViewingPhoto(photo)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <GalleryPhotoViewer photo={viewingPhoto} onClose={() => setViewingPhoto(null)} />
      <GalleryUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        patientId={patientId}
        patientName={patientName}
      />
    </div>
  );
}
