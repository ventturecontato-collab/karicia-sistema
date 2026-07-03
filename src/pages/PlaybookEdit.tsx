import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  FileVideo,
  ImageIcon,
  Loader2,
  Paperclip,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import {
  usePlaybookObjection,
  useSaveObjection,
  useUploadPlaybookMedia,
  useDeletePlaybookMedia,
  type PlaybookMediaType,
  type PlaybookStep,
} from "@/hooks/usePlaybook";

const MAX_BYTES_BY_TYPE: Record<PlaybookMediaType, number> = {
  image: 16 * 1024 * 1024,
  video: 30 * 1024 * 1024,
  document: 16 * 1024 * 1024,
};

function classifyFile(file: File): PlaybookMediaType {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (["mp4", "mov", "webm", "m4v", "3gp", "avi", "mkv"].includes(ext)) return "video";
  if (["jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "bmp"].includes(ext)) return "image";
  return "document";
}

interface LeadMsgDraft {
  id: string;
  persistedId: string | null;
  body: string;
}

interface ResponseDraft {
  id: string;
  persistedId: string | null;
  body: string;
  media_path: string | null;
  media_type: PlaybookMediaType | null;
  media_mimetype: string | null;
  media_filename: string | null;
  media_signed_url: string | null;
  uploading: boolean;
}

interface StepDraft {
  id: string;
  persistedId: string | null;
  lead_messages: LeadMsgDraft[];
  responses: ResponseDraft[];
}

const newId = () => Math.random().toString(36).slice(2, 10);

const emptyLeadMsg = (): LeadMsgDraft => ({
  id: newId(),
  persistedId: null,
  body: "",
});

const emptyResponse = (): ResponseDraft => ({
  id: newId(),
  persistedId: null,
  body: "",
  media_path: null,
  media_type: null,
  media_mimetype: null,
  media_filename: null,
  media_signed_url: null,
  uploading: false,
});

const emptyStep = (): StepDraft => ({
  id: newId(),
  persistedId: null,
  lead_messages: [emptyLeadMsg()],
  responses: [emptyResponse()],
});

const fromPersistedStep = (step: PlaybookStep): StepDraft => ({
  id: step.id,
  persistedId: step.id,
  lead_messages: step.lead_messages.map((m) => ({
    id: m.id,
    persistedId: m.id,
    body: m.body,
  })),
  responses: step.responses.map((r) => ({
    id: r.id,
    persistedId: r.id,
    body: r.body,
    media_path: r.media_path,
    media_type: r.media_type,
    media_mimetype: r.media_mimetype,
    media_filename: r.media_filename,
    media_signed_url: r.media_signed_url ?? null,
    uploading: false,
  })),
});

const PlaybookEdit = () => {
  const { objectionId } = useParams<{ objectionId: string }>();
  const navigate = useNavigate();
  const { roles } = useAuth();
  const isEdit = !!objectionId;

  const { data: existing, isLoading } = usePlaybookObjection(objectionId);
  const saveObjection = useSaveObjection();
  const uploadMedia = useUploadPlaybookMedia();
  const deleteMedia = useDeletePlaybookMedia();

  const canEdit = (roles ?? []).some((r) =>
    ["gestao", "admin_corporativo", "diretor", "platform_admin"].includes(r),
  );

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>("#3b82f6");
  const [steps, setSteps] = useState<StepDraft[]>([emptyStep()]);
  const orphanedPathsRef = useRef<string[]>([]);

  useEffect(() => {
    if (!isEdit) {
      setTitle("");
      setCategory("");
      setDescription("");
      setColor("#3b82f6");
      setSteps([emptyStep()]);
      return;
    }
    if (!existing) return;
    setTitle(existing.title);
    setCategory(existing.category ?? "");
    setDescription(existing.description ?? "");
    setColor((existing as { color?: string | null }).color || "#3b82f6");
    setSteps(
      existing.steps.length > 0
        ? existing.steps.map(fromPersistedStep)
        : [emptyStep()],
    );
  }, [isEdit, existing]);

  const handleBack = () => navigate("/crm?tab=playbook");

  const addStep = () => setSteps((arr) => [...arr, emptyStep()]);

  const removeStep = (stepId: string) => {
    const step = steps.find((s) => s.id === stepId);
    // Marca mídias órfãs pra cleanup
    if (step) {
      for (const r of step.responses) {
        if (r.media_path && !r.persistedId) {
          orphanedPathsRef.current.push(r.media_path);
        }
      }
    }
    setSteps((arr) => arr.filter((s) => s.id !== stepId));
  };

  const patchStep = (stepId: string, patch: Partial<StepDraft>) =>
    setSteps((arr) => arr.map((s) => (s.id === stepId ? { ...s, ...patch } : s)));

  const addLeadMsg = (stepId: string) =>
    patchStep(stepId, {
      lead_messages: [
        ...(steps.find((s) => s.id === stepId)?.lead_messages ?? []),
        emptyLeadMsg(),
      ],
    });

  const updateLeadMsg = (stepId: string, msgId: string, body: string) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;
    patchStep(stepId, {
      lead_messages: step.lead_messages.map((m) =>
        m.id === msgId ? { ...m, body } : m,
      ),
    });
  };

  const removeLeadMsg = (stepId: string, msgId: string) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;
    patchStep(stepId, {
      lead_messages: step.lead_messages.filter((m) => m.id !== msgId),
    });
  };

  const addResponse = (stepId: string) =>
    patchStep(stepId, {
      responses: [
        ...(steps.find((s) => s.id === stepId)?.responses ?? []),
        emptyResponse(),
      ],
    });

  const updateResponse = (
    stepId: string,
    respId: string,
    patch: Partial<ResponseDraft>,
  ) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;
    patchStep(stepId, {
      responses: step.responses.map((r) =>
        r.id === respId ? { ...r, ...patch } : r,
      ),
    });
  };

  const removeResponse = (stepId: string, respId: string) => {
    const step = steps.find((s) => s.id === stepId);
    if (!step) return;
    const target = step.responses.find((r) => r.id === respId);
    if (target?.media_path && !target.persistedId) {
      orphanedPathsRef.current.push(target.media_path);
    }
    patchStep(stepId, {
      responses: step.responses.filter((r) => r.id !== respId),
    });
  };

  const handleUploadMedia = async (
    stepId: string,
    respId: string,
    file: File | null,
  ) => {
    if (!file) return;
    const type = classifyFile(file);
    const maxBytes = MAX_BYTES_BY_TYPE[type];
    if (file.size > maxBytes) {
      const mb = Math.round(maxBytes / 1024 / 1024);
      toast.error(`Arquivo muito grande — limite ${mb}MB pra ${type}`);
      return;
    }
    updateResponse(stepId, respId, { uploading: true });
    try {
      const result = await uploadMedia.mutateAsync({
        file,
        objectionId: objectionId ?? "draft",
        type,
      });
      // Mídia anterior (se houver) vira órfã
      const step = steps.find((s) => s.id === stepId);
      const target = step?.responses.find((r) => r.id === respId);
      if (target?.media_path) {
        orphanedPathsRef.current.push(target.media_path);
      }
      updateResponse(stepId, respId, {
        media_path: result.media_path,
        media_type: result.media_type,
        media_mimetype: result.media_mimetype,
        media_filename: result.media_filename,
        media_signed_url: result.media_signed_url,
        uploading: false,
      });
    } catch {
      updateResponse(stepId, respId, { uploading: false });
    }
  };

  const handleRemoveMedia = (stepId: string, respId: string) => {
    const step = steps.find((s) => s.id === stepId);
    const target = step?.responses.find((r) => r.id === respId);
    if (target?.media_path) {
      orphanedPathsRef.current.push(target.media_path);
    }
    updateResponse(stepId, respId, {
      media_path: null,
      media_type: null,
      media_mimetype: null,
      media_filename: null,
      media_signed_url: null,
    });
  };

  const canSave =
    canEdit &&
    title.trim().length > 0 &&
    steps.length > 0 &&
    steps.every((s) => s.responses.some((r) => r.body.trim().length > 0)) &&
    steps.every((s) => s.responses.every((r) => !r.uploading)) &&
    !saveObjection.isPending;

  const handleSave = async () => {
    if (!canSave) return;
    try {
      // Cada step precisa ter pelo menos 1 response com body
      const cleanSteps = steps.map((s) => ({
        id: s.persistedId ?? undefined,
        lead_messages: s.lead_messages
          .filter((m) => m.body.trim().length > 0)
          .map((m) => ({
            id: m.persistedId ?? undefined,
            body: m.body.trim(),
          })),
        responses: s.responses
          .filter((r) => r.body.trim().length > 0)
          .map((r) => ({
            id: r.persistedId ?? undefined,
            body: r.body.trim(),
            media_path: r.media_path,
            media_type: r.media_type,
            media_mimetype: r.media_mimetype,
            media_filename: r.media_filename,
          })),
      }));

      await saveObjection.mutateAsync({
        objectionId,
        objection: {
          title: title.trim(),
          category: category.trim() || null,
          description: description.trim() || null,
          color: color || null,
        },
        steps: cleanSteps,
      });

      // Cleanup de mídias órfãs (best-effort)
      for (const path of orphanedPathsRef.current) {
        deleteMedia.mutate(path);
      }
      orphanedPathsRef.current = [];

      toast.success(isEdit ? "Objeção salva" : "Objeção criada");
      navigate("/crm?tab=playbook");
    } catch {
      /* erros já mostrados por toast */
    }
  };

  if (isEdit && isLoading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (isEdit && !existing) {
    return (
      <div className="space-y-4 p-6">
        <Button variant="ghost" size="sm" onClick={handleBack} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Playbook
        </Button>
        <Card className="p-6 text-center text-sm text-muted-foreground">
          Objeção não encontrada.
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/50 bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleBack} className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Voltar ao Playbook</span>
            <span className="sm:hidden">Voltar</span>
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {!canEdit && (
            <span className="text-xs text-muted-foreground">
              Modo leitura (sem permissão para editar)
            </span>
          )}
          {canEdit && (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={handleSave}
              disabled={!canSave}
            >
              {saveObjection.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? "Salvar alterações" : "Criar objeção"}
            </Button>
          )}
        </div>
      </header>

      <Card className="p-4 sm:p-5">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pe-title" className="text-xs">
              Título *
            </Label>
            <Input
              id="pe-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Cliente diz que está caro"
              disabled={!canEdit}
              className="text-base font-medium"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="pe-category" className="text-xs">
                Categoria
              </Label>
              <Input
                id="pe-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Preço, Tempo, Urgência..."
                disabled={!canEdit}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pe-description" className="text-xs">
                Descrição
              </Label>
              <Input
                id="pe-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Quando aplicar (opcional)"
                disabled={!canEdit}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pe-color" className="text-xs">
                Cor
              </Label>
              <div className="flex items-center gap-1.5">
                <input
                  id="pe-color"
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  disabled={!canEdit}
                  className="h-9 w-9 cursor-pointer rounded-md border border-input bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
                  title="Cor de destaque (borda esquerda)"
                />
                <Input
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  placeholder="#3b82f6"
                  disabled={!canEdit}
                  className="w-[90px] font-mono text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div
        className={cn(
          "space-y-4 rounded-2xl border border-border/50 p-3 sm:p-5",
          "bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.05)_1px,transparent_0)] bg-[length:16px_16px]",
          "dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.05)_1px,transparent_0)]",
        )}
      >
        {steps.map((step, idx) => (
          <StepEditor
            key={step.id}
            stepNumber={idx + 1}
            step={step}
            canEdit={canEdit}
            canRemove={steps.length > 1 && canEdit}
            onRemoveStep={() => removeStep(step.id)}
            onAddLeadMsg={() => addLeadMsg(step.id)}
            onUpdateLeadMsg={(msgId, body) => updateLeadMsg(step.id, msgId, body)}
            onRemoveLeadMsg={(msgId) => removeLeadMsg(step.id, msgId)}
            onAddResponse={() => addResponse(step.id)}
            onUpdateResponseBody={(respId, body) =>
              updateResponse(step.id, respId, { body })
            }
            onRemoveResponse={(respId) => removeResponse(step.id, respId)}
            onUploadMedia={(respId, file) =>
              handleUploadMedia(step.id, respId, file)
            }
            onRemoveMedia={(respId) => handleRemoveMedia(step.id, respId)}
          />
        ))}

        {canEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mx-auto flex w-fit gap-1.5"
            onClick={addStep}
          >
            <Plus className="h-4 w-4" />
            Adicionar passo
          </Button>
        )}
      </div>
    </div>
  );
};

interface StepEditorProps {
  stepNumber: number;
  step: StepDraft;
  canEdit: boolean;
  canRemove: boolean;
  onRemoveStep: () => void;
  onAddLeadMsg: () => void;
  onUpdateLeadMsg: (msgId: string, body: string) => void;
  onRemoveLeadMsg: (msgId: string) => void;
  onAddResponse: () => void;
  onUpdateResponseBody: (respId: string, body: string) => void;
  onRemoveResponse: (respId: string) => void;
  onUploadMedia: (respId: string, file: File | null) => void;
  onRemoveMedia: (respId: string) => void;
}

const StepEditor = (props: StepEditorProps) => {
  const {
    stepNumber,
    step,
    canEdit,
    canRemove,
    onRemoveStep,
    onAddLeadMsg,
    onUpdateLeadMsg,
    onRemoveLeadMsg,
    onAddResponse,
    onUpdateResponseBody,
    onRemoveResponse,
    onUploadMedia,
    onRemoveMedia,
  } = props;

  return (
    <Card className="space-y-3 p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2">
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
            Passo {stepNumber}
          </span>
        </div>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            onClick={onRemoveStep}
            aria-label="Remover passo"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Mensagens do lead — balões cinza esquerda */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          💬 Mensagem do lead (variações)
        </p>
        {step.lead_messages.length === 0 && (
          <p className="text-[11px] italic text-muted-foreground">
            Nenhuma variação. SDR vai ver só sua resposta.
          </p>
        )}
        {step.lead_messages.map((m, idx) => (
          <div key={m.id} className="flex items-start gap-2">
            <div className="flex-1 rounded-2xl rounded-tl-sm bg-muted px-3 py-2">
              <span className="block text-[10px] font-medium uppercase text-muted-foreground">
                Variação {idx + 1}
              </span>
              <Textarea
                rows={2}
                value={m.body}
                onChange={(e) => onUpdateLeadMsg(m.id, e.target.value)}
                placeholder='Ex: "Tá muito caro pra mim"'
                disabled={!canEdit}
                className="mt-1 resize-none border-0 bg-transparent p-0 text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
            {canEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => onRemoveLeadMsg(m.id)}
                aria-label="Remover variação"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        ))}
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 text-[11px]"
            onClick={onAddLeadMsg}
          >
            <Plus className="h-3 w-3" />
            Adicionar variação do lead
          </Button>
        )}
      </div>

      {/* Respostas SDR — balões primary direita */}
      <div className="space-y-2">
        <p className="text-right text-[11px] font-medium uppercase tracking-wide text-primary">
          ↗️ Sua resposta (variações) *
        </p>
        {step.responses.map((r, idx) => (
          <ResponseEditor
            key={r.id}
            variantNumber={idx + 1}
            response={r}
            canEdit={canEdit}
            canRemove={step.responses.length > 1 && canEdit}
            onUpdateBody={(body) => onUpdateResponseBody(r.id, body)}
            onRemove={() => onRemoveResponse(r.id)}
            onUploadMedia={(file) => onUploadMedia(r.id, file)}
            onRemoveMedia={() => onRemoveMedia(r.id)}
          />
        ))}
        {canEdit && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-[11px]"
              onClick={onAddResponse}
            >
              <Plus className="h-3 w-3" />
              Variação de resposta
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
};

const ResponseEditor = ({
  variantNumber,
  response,
  canEdit,
  canRemove,
  onUpdateBody,
  onRemove,
  onUploadMedia,
  onRemoveMedia,
}: {
  variantNumber: number;
  response: ResponseDraft;
  canEdit: boolean;
  canRemove: boolean;
  onUpdateBody: (body: string) => void;
  onRemove: () => void;
  onUploadMedia: (file: File | null) => void;
  onRemoveMedia: () => void;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-start justify-end gap-2">
      {canRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mt-1 h-7 w-7 text-muted-foreground hover:text-destructive"
          onClick={onRemove}
          aria-label="Remover variação"
        >
          <X className="h-3 w-3" />
        </Button>
      )}
      <div className="max-w-[88%] flex-1 rounded-2xl rounded-tr-sm border border-primary/20 bg-primary/10 px-3 py-2">
        <span className="block text-[10px] font-medium uppercase text-primary">
          Variação {variantNumber}
        </span>
        <Textarea
          rows={3}
          value={response.body}
          onChange={(e) => onUpdateBody(e.target.value)}
          placeholder="Como o SDR vai responder..."
          disabled={!canEdit}
          className="mt-1 resize-none border-0 bg-transparent p-0 text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
        />

        <div className="mt-2">
          {response.uploading ? (
            <div className="flex items-center gap-2 rounded-md border border-dashed bg-background/50 px-3 py-2 text-[11px] text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Enviando mídia...
            </div>
          ) : response.media_path ? (
            <div className="flex items-start gap-2 rounded-md border bg-card p-2">
              <MediaThumb
                type={response.media_type}
                signedUrl={response.media_signed_url}
                filename={response.media_filename}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {response.media_filename}
                </p>
                <p className="text-[10px] text-muted-foreground">{response.media_type}</p>
                {canEdit && (
                  <div className="mt-1 flex gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 text-[10px]"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Trocar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[10px] text-muted-foreground hover:text-destructive"
                      onClick={onRemoveMedia}
                    >
                      <X className="h-3 w-3" />
                      Remover
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : canEdit ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-md border border-dashed bg-background/40 px-3 py-2 text-[11px] text-muted-foreground transition-colors",
                "hover:border-primary/50 hover:bg-background",
              )}
            >
              <Paperclip className="h-3 w-3" />
              Anexar imagem/vídeo
            </button>
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              onUploadMedia(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </div>
  );
};

const MediaThumb = ({
  type,
  signedUrl,
  filename,
}: {
  type: PlaybookMediaType | null;
  signedUrl: string | null;
  filename: string | null;
}) => {
  const size = "h-12 w-12";
  if (type === "image" && signedUrl) {
    return (
      <img
        src={signedUrl}
        alt={filename ?? "preview"}
        className={cn(size, "shrink-0 rounded object-cover")}
      />
    );
  }
  if (type === "video") {
    return (
      <div className={cn(size, "flex shrink-0 items-center justify-center rounded bg-muted")}>
        <FileVideo className="h-5 w-5 text-muted-foreground" />
      </div>
    );
  }
  if (type === "document") {
    return (
      <div className={cn(size, "flex shrink-0 items-center justify-center rounded bg-muted")}>
        <FileText className="h-5 w-5 text-muted-foreground" />
      </div>
    );
  }
  return (
    <div className={cn(size, "flex shrink-0 items-center justify-center rounded bg-muted")}>
      <ImageIcon className="h-5 w-5 text-muted-foreground" />
    </div>
  );
};

export default PlaybookEdit;
