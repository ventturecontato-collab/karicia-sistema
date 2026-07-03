import { useState, useRef, useCallback, useEffect } from "react";
import { Upload, X, FileText, Image as ImageIcon, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  validateFile,
  isImageFile,
  compressImage,
  generateThumbnail,
  formatFileSize,
  uploadToStorage,
  type UploadedFile,
  type FileItem,
  type FileStatus,
} from "@/utils/fileUpload";
import { toast } from "sonner";

interface FileUploaderProps {
  onUpload: (files: UploadedFile[]) => void;
  accept?: string;
  maxSizeMB?: number;
  maxFiles?: number;
  bucketName: string;
  storagePath: string;
  multiple?: boolean;
  disabled?: boolean;
}

let fileIdCounter = 0;

const FileUploader = ({
  onUpload,
  accept = "image/*,application/pdf",
  maxSizeMB = 10,
  maxFiles = 10,
  bucketName,
  storagePath,
  multiple = true,
  disabled = false,
}: FileUploaderProps) => {
  const [items, setItems] = useState<FileItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cleanup previews on unmount
  useEffect(() => {
    return () => {
      items.forEach((item) => {
        if (item.preview) URL.revokeObjectURL(item.preview);
      });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const newFiles = Array.from(fileList);
      const remaining = maxFiles - items.length;
      if (remaining <= 0) {
        toast.error(`Máximo de ${maxFiles} arquivos atingido`);
        return;
      }
      const toAdd = newFiles.slice(0, remaining);

      const newItems: FileItem[] = toAdd.map((file) => {
        const error = validateFile(file, accept, maxSizeMB);
        return {
          id: `file-${++fileIdCounter}`,
          file,
          status: error ? "error" : "pending",
          progress: 0,
          preview: isImageFile(file) ? URL.createObjectURL(file) : undefined,
          error: error ?? undefined,
        };
      });

      setItems((prev) => [...prev, ...newItems]);
    },
    [items.length, maxFiles, accept, maxSizeMB]
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => {
      const item = prev.find((i) => i.id === id);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (!disabled && !uploading) addFiles(e.dataTransfer.files);
    },
    [addFiles, disabled, uploading]
  );

  const updateItem = (id: string, patch: Partial<FileItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const handleUpload = async () => {
    const validItems = items.filter((i) => i.status === "pending");
    if (validItems.length === 0) return;

    setUploading(true);
    const results: UploadedFile[] = [];

    for (const item of validItems) {
      try {
        // Compress
        updateItem(item.id, { status: "compressing", progress: 10 });
        const processed = await compressImage(item.file);

        // Upload main file
        updateItem(item.id, { status: "uploading", progress: 30 });
        const timestamp = Date.now();
        const safeName = processed.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const mainPath = `${storagePath}/${timestamp}_${safeName}`;
        await uploadToStorage(bucketName, mainPath, processed);
        updateItem(item.id, { progress: 70 });

        // Upload thumbnail
        let thumbnailPath: string | undefined;
        const thumbBlob = await generateThumbnail(item.file);
        if (thumbBlob) {
          const thumbName = safeName.replace(/\.\w+$/, "_thumb.jpg");
          thumbnailPath = `${storagePath}/${timestamp}_${thumbName}`;
          await uploadToStorage(bucketName, thumbnailPath, thumbBlob, "image/jpeg");
        }
        updateItem(item.id, { progress: 90 });

        const result: UploadedFile = {
          url: mainPath,
          thumbnailUrl: thumbnailPath,
          fileName: item.file.name,
          fileSize: processed.size,
          path: mainPath,
        };

        updateItem(item.id, { status: "done", progress: 100, result });
        results.push(result);
      } catch (err: any) {
        updateItem(item.id, {
          status: "error",
          error: err?.message || "Erro no upload",
          progress: 0,
        });
        toast.error(`Erro ao enviar ${item.file.name}`);
      }
    }

    setUploading(false);
    if (results.length > 0) onUpload(results);
  };

  const pendingCount = items.filter((i) => i.status === "pending").length;

  const statusIcon = (status: FileStatus) => {
    switch (status) {
      case "compressing":
      case "uploading":
        return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
      case "done":
        return <CheckCircle2 className="h-4 w-4 text-success" />;
      case "error":
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        className={cn(
          "relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-all cursor-pointer",
          dragOver
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50",
          (disabled || uploading) && "pointer-events-none opacity-50"
        )}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <Upload
          className={cn(
            "mb-2 h-8 w-8 transition-transform",
            dragOver ? "text-primary scale-110" : "text-muted-foreground"
          )}
        />
        <p className="text-sm font-medium">
          {dragOver ? "Solte os arquivos aqui" : "Arraste ou clique para selecionar"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Máx. {maxSizeMB}MB por arquivo • Até {maxFiles} arquivo(s)
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept={accept}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {/* File list */}
      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "flex items-center gap-3 rounded-md border p-2.5 text-sm",
                item.status === "error" && "border-destructive/30 bg-destructive/5"
              )}
            >
              {/* Preview / icon */}
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-muted overflow-hidden">
                {item.preview ? (
                  <img
                    src={item.preview}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FileText className="h-5 w-5 text-muted-foreground" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{item.file.name}</span>
                  {statusIcon(item.status)}
                </div>
                {item.error ? (
                  <p className="text-xs text-destructive">{item.error}</p>
                ) : item.status === "uploading" || item.status === "compressing" ? (
                  <Progress value={item.progress} className="h-1.5" />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(item.file.size)}
                  </p>
                )}
              </div>

              {/* Remove */}
              {(item.status === "pending" || item.status === "error") && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeItem(item.id);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {pendingCount > 0 && (
        <Button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full gap-2"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Enviando...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" /> Enviar {pendingCount} arquivo(s)
            </>
          )}
        </Button>
      )}
    </div>
  );
};

export default FileUploader;
