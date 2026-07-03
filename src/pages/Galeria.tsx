import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Images, ChevronLeft, ChevronRight } from "lucide-react";
import { useGalleryPhotos } from "@/hooks/useGallery";
import { GALLERY_PROCEDURE_TYPES } from "@/types/gallery";
import type { GalleryPhoto } from "@/types/gallery";
import GalleryPhotoCard from "@/components/gallery/GalleryPhotoCard";
import GalleryPhotoViewer from "@/components/gallery/GalleryPhotoViewer";

const PAGE_SIZE = 12;

const Galeria = () => {
  const [procedureType, setProcedureType] = useState("");
  const [page, setPage] = useState(0);
  const [viewingPhoto, setViewingPhoto] = useState<GalleryPhoto | null>(null);

  const { data, isLoading } = useGalleryPhotos({
    procedureType: procedureType || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const photos = data?.data || [];
  const totalCount = data?.count || 0;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Images className="h-6 w-6" />
            Galeria Antes/Depois
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Portfolio de procedimentos esteticos com resultados reais
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={procedureType} onValueChange={(v) => { setProcedureType(v === "all" ? "" : v); setPage(0); }}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Todos os procedimentos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os procedimentos</SelectItem>
            {GALLERY_PROCEDURE_TYPES.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="text-sm text-muted-foreground ml-auto">
          {totalCount} foto{totalCount !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="text-center py-16">
          <Images className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-muted-foreground">Nenhuma foto na galeria ainda.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Adicione fotos antes/depois pelo prontuario do paciente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <GalleryPhotoCard
              key={photo.id}
              photo={photo}
              onClick={() => setViewingPhoto(photo)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {page + 1} de {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Viewer dialog */}
      <GalleryPhotoViewer photo={viewingPhoto} onClose={() => setViewingPhoto(null)} />
    </div>
  );
};

export default Galeria;
