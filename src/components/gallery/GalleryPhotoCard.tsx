import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ShieldCheck, ShieldOff } from "lucide-react";
import type { GalleryPhoto } from "@/types/gallery";

interface Props {
  photo: GalleryPhoto;
  onClick: () => void;
}

export default function GalleryPhotoCard({ photo, onClick }: Props) {
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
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
        console.error("[GalleryPhotoCard] Failed to load thumbnails:", err);
      }
    };
    loadUrls();
    return () => { mounted = false; };
  }, [photo.before_image_url, photo.after_image_url]);

  return (
    <Card className="overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all" onClick={onClick}>
      <CardContent className="p-0">
        {/* Thumbnails */}
        <div className="flex h-36">
          <div className="flex-1 bg-muted/30 relative overflow-hidden">
            {beforeUrl ? (
              <img src={beforeUrl} alt="Antes" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">Antes</div>
            )}
            <span className="absolute bottom-1 left-1 text-[10px] bg-black/60 text-white px-1.5 py-0.5 rounded">Antes</span>
          </div>
          <div className="flex-1 bg-muted/30 relative overflow-hidden border-l">
            {afterUrl ? (
              <img src={afterUrl} alt="Depois" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">Depois</div>
            )}
            <span className="absolute bottom-1 left-1 text-[10px] bg-black/60 text-white px-1.5 py-0.5 rounded">Depois</span>
          </div>
        </div>

        {/* Info */}
        <div className="p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="text-[10px] h-5">{photo.procedure_type}</Badge>
            {photo.consent_given ? (
              <ShieldCheck className="h-3.5 w-3.5 text-green-500" />
            ) : (
              <ShieldOff className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </div>
          {photo.description && (
            <p className="text-xs line-clamp-1 text-muted-foreground">{photo.description}</p>
          )}
          <div className="flex items-center justify-between">
            {photo.days_after != null && (
              <span className="text-[10px] text-muted-foreground">{photo.days_after} dias apos</span>
            )}
            <span className="text-[10px] text-muted-foreground ml-auto">
              {formatDistanceToNow(new Date(photo.created_at), { addSuffix: true, locale: ptBR })}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
