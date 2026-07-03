import { useEffect, useState } from "react";
import imageCompression from "browser-image-compression";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FileText, Loader2, Send } from "lucide-react";

type MediaType = "image" | "video" | "document";

interface Props {
  file: File | null;
  type: MediaType;
  onSend: (file: File, caption: string) => void;
  onCancel: () => void;
  /** Pré-preenche o campo de legenda (ex.: response do PlaybookPanel). */
  initialCaption?: string;
}

function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

const MediaPreviewDialog = ({ file, type, onSend, onCancel, initialCaption }: Props) => {
  const [caption, setCaption] = useState(initialCaption ?? "");

  // Quando um novo arquivo entra, re-aplica a legenda inicial (ex: vinda do playbook).
  useEffect(() => {
    if (file) setCaption(initialCaption ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const [keepOriginal, setKeepOriginal] = useState(false);
  const [compressed, setCompressed] = useState<File | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const open = !!file;

  // Lifecycle do blob URL: cria quando file/compressed muda, revoga no cleanup.
  // Usamos useState em vez de useMemo pra garantir que o cleanup sempre
  // referencie a URL correta (useMemo em StrictMode pode gerar mismatch).
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const source = compressed ?? file;
    const url = URL.createObjectURL(source);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, compressed]);

  // Reset ao fechar
  useEffect(() => {
    if (!file) {
      setCaption("");
      setKeepOriginal(false);
      setCompressed(null);
      setSending(false);
    }
  }, [file]);

  // Compressao automatica para image (nao comprime video/document)
  useEffect(() => {
    let cancelled = false;
    if (!file || type !== "image" || keepOriginal) {
      if (!keepOriginal) setCompressed(null);
      return;
    }
    setCompressing(true);
    imageCompression(file, {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      initialQuality: 0.85,
    })
      .then((result) => {
        if (!cancelled) setCompressed(result);
      })
      .catch(() => {
        if (!cancelled) setCompressed(null);
      })
      .finally(() => {
        if (!cancelled) setCompressing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file, type, keepOriginal]);

  if (!file) return null;

  const finalFile = compressed ?? file;
  const savings =
    compressed && file.size > 0
      ? Math.max(0, Math.round((1 - compressed.size / file.size) * 100))
      : 0;

  const handleSend = () => {
    setSending(true);
    onSend(finalFile, caption.trim());
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !sending) onCancel();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {type === "image" ? "Enviar imagem" : type === "video" ? "Enviar video" : "Enviar arquivo"}
          </DialogTitle>
          <DialogDescription>
            Pre-visualize e adicione uma legenda antes de enviar pelo WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            {type === "image" && previewUrl && (
              <img
                src={previewUrl}
                alt="Preview"
                className="mx-auto max-h-[300px] rounded-md object-contain"
              />
            )}
            {type === "video" && previewUrl && (
              <video
                key={previewUrl}
                src={previewUrl}
                controls
                playsInline
                preload="auto"
                className="mx-auto max-h-[300px] w-full rounded-md bg-black"
              />
            )}
            {type === "document" && (
              <div className="flex items-center gap-3 py-2">
                <FileText className="h-8 w-8 text-blue-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                </div>
              </div>
            )}

            {type === "image" && (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                {compressing ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Comprimindo...</span>
                  </>
                ) : compressed ? (
                  <>
                    <Badge variant="secondary" className="text-[10px]">
                      Compactado {savings}%
                    </Badge>
                    <span>
                      {formatBytes(file.size)} → {formatBytes(compressed.size)}
                    </span>
                  </>
                ) : (
                  <span>{formatBytes(file.size)} (original)</span>
                )}
              </div>
            )}
            {type === "video" && (
              <p className="mt-2 text-xs text-muted-foreground">
                {file.name} · {formatBytes(file.size)}
              </p>
            )}
          </div>

          {type === "image" && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="keep-original"
                checked={keepOriginal}
                onCheckedChange={(v) => setKeepOriginal(v === true)}
              />
              <Label htmlFor="keep-original" className="text-sm cursor-pointer">
                Manter qualidade original (nao compactar)
              </Label>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="caption" className="text-sm">
              Legenda (opcional)
            </Label>
            <Textarea
              id="caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 1024))}
              placeholder="Adicione uma legenda..."
              rows={2}
              maxLength={1024}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={sending}>
            Cancelar
          </Button>
          <Button
            onClick={handleSend}
            disabled={sending || compressing}
            className="gap-1.5"
          >
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Enviar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MediaPreviewDialog;
