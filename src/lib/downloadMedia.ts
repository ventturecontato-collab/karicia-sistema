import { format, parseISO } from "date-fns";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { extractStoragePath } from "@/lib/storageUrl";

const BUCKET = "whatsapp-media";

export interface DownloadMediaOptions {
  url: string;
  /** "image" | "video" | "audio" | "document" (string aberta para resiliência) */
  messageType: string;
  /** Nome de base para o arquivo (ex: nome do lead). Default: "midia". */
  baseName?: string | null;
  /** Data da mensagem para compor o nome. ISO string ou Date. Default: agora. */
  timestamp?: string | Date | null;
  /** Nome original do documento (preserva extensão). Só usado para documentos. */
  originalFilename?: string | null;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

const TYPE_TO_EXT: Record<string, string> = {
  image: "jpg",
  video: "mp4",
  audio: "ogg",
  document: "bin",
};

const sanitize = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // remove acentos
    .replace(/[^a-zA-Z0-9-_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40) || "midia";

const extFromBlob = (blob: Blob): string | null => {
  const t = blob.type.split(";")[0].trim().toLowerCase();
  return MIME_TO_EXT[t] ?? null;
};

const extFromOriginal = (filename: string | null | undefined): string | null => {
  if (!filename) return null;
  const m = filename.match(/\.([a-zA-Z0-9]{1,8})$/);
  return m ? m[1].toLowerCase() : null;
};

const buildFilename = (
  baseName: string | null | undefined,
  timestamp: string | Date | null | undefined,
  ext: string,
): string => {
  const safeBase = sanitize(baseName?.trim() || "midia");
  const date = (() => {
    if (!timestamp) return new Date();
    if (timestamp instanceof Date) return timestamp;
    try {
      return parseISO(timestamp);
    } catch {
      return new Date();
    }
  })();
  const stamp = format(date, "yyyy-MM-dd_HH-mm");
  return `${safeBase}-${stamp}.${ext}`;
};

const triggerBrowserDownload = (blob: Blob, filename: string) => {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoga depois de um tick para não cancelar o download em Firefox
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

/**
 * Baixa a mídia de uma mensagem em formato original (.jpg/.png/.mp4/...).
 *
 * Estratégia:
 * 1. Se a URL é do bucket privado `whatsapp-media`, usa supabase.storage
 *    .download(path) — retorna Blob com MIME correto e sem CORS issues.
 * 2. Se é URL externa (CDN/uazapi legacy), tenta fetch direto com modo cors.
 *    Se CORS bloquear, abre em nova aba com toast pedindo "Salvar como".
 *
 * Toast informa progresso e resultado.
 */
export async function downloadMedia(opts: DownloadMediaOptions): Promise<void> {
  const { url, messageType, baseName, timestamp, originalFilename } = opts;
  if (!url) {
    toast.error("Mídia indisponível");
    return;
  }

  const toastId = toast.loading("Baixando mídia...");

  try {
    let blob: Blob | null = null;

    const path = extractStoragePath(url);
    if (path) {
      const { data, error } = await supabase.storage.from(BUCKET).download(path);
      if (error || !data) throw error ?? new Error("Falha no Supabase Storage");
      blob = data;
    } else {
      // URL externa — tenta fetch com CORS
      const res = await fetch(url, { mode: "cors", credentials: "omit" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    }

    if (!blob) throw new Error("Blob vazio");

    const ext =
      (messageType === "document" ? extFromOriginal(originalFilename) : null) ??
      extFromBlob(blob) ??
      extFromOriginal(originalFilename) ??
      TYPE_TO_EXT[messageType] ??
      "bin";

    const filename = buildFilename(baseName, timestamp, ext);
    triggerBrowserDownload(blob, filename);

    toast.success("Download concluído", { id: toastId });
  } catch (err) {
    // Fallback: tenta abrir em nova aba para o user usar "Salvar como"
    try {
      window.open(url, "_blank", "noopener,noreferrer");
      toast.message("Download direto bloqueado", {
        id: toastId,
        description:
          "A mídia foi aberta em nova aba. Use clique direito → Salvar como.",
      });
    } catch {
      toast.error("Falha ao baixar mídia", {
        id: toastId,
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }
}
