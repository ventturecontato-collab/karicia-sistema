import { supabase } from "@/integrations/supabase/client";

export interface UploadedFile {
  url: string;
  thumbnailUrl?: string;
  fileName: string;
  fileSize: number;
  path: string;
}

export type FileStatus = "pending" | "compressing" | "uploading" | "done" | "error";

export interface FileItem {
  id: string;
  file: File;
  status: FileStatus;
  progress: number;
  preview?: string;
  error?: string;
  result?: UploadedFile;
}

export function validateFile(
  file: File,
  accept: string,
  maxSizeMB: number
): string | null {
  if (file.size > maxSizeMB * 1024 * 1024) {
    return `Arquivo excede ${maxSizeMB}MB (${formatFileSize(file.size)})`;
  }

  if (!accept) return null;

  const acceptedTypes = accept.split(",").map((t) => t.trim());
  const fileType = file.type;
  const fileExt = `.${file.name.split(".").pop()?.toLowerCase()}`;

  const isAccepted = acceptedTypes.some((accepted) => {
    if (accepted.startsWith(".")) return fileExt === accepted;
    if (accepted.endsWith("/*")) return fileType.startsWith(accepted.replace("/*", "/"));
    return fileType === accepted;
  });

  if (!isAccepted) {
    return `Tipo de arquivo não permitido: ${fileExt}`;
  }

  return null;
}

export function isImageFile(file: File | string): boolean {
  if (typeof file === "string") {
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(file);
  }
  return file.type.startsWith("image/");
}

export async function compressImage(
  file: File,
  maxWidth = 2048,
  quality = 0.8
): Promise<File> {
  if (!isImageFile(file) || file.size <= 2 * 1024 * 1024) return file;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas não suportado"));

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error("Falha na compressão"));
          const compressed = new File([blob], file.name.replace(/\.\w+$/, ".jpg"), {
            type: "image/jpeg",
          });
          resolve(compressed);
        },
        "image/jpeg",
        quality
      );
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new Error("Falha ao carregar imagem"));
    };
    img.src = URL.createObjectURL(file);
  });
}

export async function generateThumbnail(
  file: File,
  size = 200
): Promise<Blob | null> {
  if (!isImageFile(file)) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      const scale = Math.min(size / width, size / height);
      const w = Math.round(width * scale);
      const h = Math.round(height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);

      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(img.src);
          resolve(blob);
        },
        "image/jpeg",
        0.7
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      resolve(null);
    };
    img.src = URL.createObjectURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function uploadToStorage(
  bucket: string,
  path: string,
  file: File | Blob,
  contentType?: string
): Promise<string> {
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: contentType || (file as File).type, upsert: false });
  if (error) throw error;
  return path;
}

export async function createSignedUrl(
  bucket: string,
  path: string,
  expiresIn = 3600
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}
