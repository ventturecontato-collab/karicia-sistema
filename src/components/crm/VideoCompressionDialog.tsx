import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { FileVideo, Gauge, Loader2, Scissors, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import {
  compressVideo,
  trimVideoKeepQuality,
  getVideoDuration,
  MAX_TRIMMED_SECONDS,
  maxTrimForQualityPreserving,
} from "@/utils/videoCompression";

const TARGET_BYTES = 30 * 1024 * 1024; // 30MB

type Stage =
  | "loading_duration"
  | "choose_method"
  | "trim_quality_ui"
  | "trimming_quality"
  | "compressing_720p"
  | "compressing_480p"
  | "trim_compress_ui"
  | "compressing_trimmed"
  | "error";

interface Props {
  file: File | null;
  onCompressed: (file: File) => void;
  onCancel: () => void;
}

function fmtSeconds(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
function fmtBytes(b: number): string {
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

const VideoCompressionDialog = ({ file, onCompressed, onCancel }: Props) => {
  const open = !!file;
  const [stage, setStage] = useState<Stage>("loading_duration");
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState<number>(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Max duracao que cabe em 30MB preservando qualidade original
  const maxSecondsKeepQuality = file && duration > 0
    ? maxTrimForQualityPreserving(file.size, duration)
    : 0;

  // Gera blob URL pra preview
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Quando abre com arquivo novo: carrega duracao, decide proximo passo
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setStage("loading_duration");
    setProgress(0);
    setError(null);

    (async () => {
      try {
        const d = await getVideoDuration(file);
        if (cancelled) return;
        setDuration(d);
        setTrimStart(0);
        setTrimEnd(Math.min(d, MAX_TRIMMED_SECONDS));
        setStage("choose_method");
      } catch {
        if (cancelled) return;
        // Sem duracao? pula direto pra compressao (nao ha como calcular trim)
        runPass("720p");
      }
    })();

    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  async function runTrimQuality(start: number, end: number) {
    if (!file) return;
    setStage("trimming_quality");
    setProgress(0);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const out = await trimVideoKeepQuality(file, start, end, {
        signal: ctrl.signal,
        onProgress: (p) => setProgress(p),
      });
      if (out.size <= TARGET_BYTES) {
        onCompressed(out);
      } else {
        // Muito raro com margem de 10%, mas se acontecer avisa
        toast.error(`Corte ficou em ${fmtBytes(out.size)} (>30MB). Reduza mais o intervalo.`);
        setStage("trim_quality_ui");
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      console.error("[VideoCompression] Trim sem re-encode falhou:", err);
      setError((err as Error)?.message || "Erro ao cortar video");
      setStage("error");
    }
  }

  async function runPass(preset: "720p" | "480p", trim?: { start: number; end: number }) {
    if (!file) return;
    const stageLabel: Stage =
      trim ? "compressing_trimmed" : preset === "480p" ? "compressing_480p" : "compressing_720p";
    setStage(stageLabel);
    setProgress(0);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const out = await compressVideo(file, {
        preset,
        trimStart: trim?.start,
        trimEnd: trim?.end,
        onProgress: (p) => setProgress(p),
        signal: ctrl.signal,
      });

      if (out.size <= TARGET_BYTES) {
        onCompressed(out);
        return;
      }

      if (preset === "720p" && !trim) {
        await runPass("480p");
      } else if (preset === "480p" && !trim) {
        setStage("trim_compress_ui");
      } else {
        setStage("trim_compress_ui");
        toast.error("Mesmo cortado, o video ainda excede 30MB. Reduza o intervalo.");
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      console.error("[VideoCompression] Falha:", err);
      setError((err as Error)?.message || "Erro ao comprimir video");
      setStage("error");
    }
  }

  const handleCancel = () => {
    abortRef.current?.abort();
    onCancel();
  };

  const handleChooseTrimQuality = () => {
    // Ajusta trimEnd pra nao passar do maximo calculado por bitrate
    const cap = Math.min(duration, maxSecondsKeepQuality);
    if (cap <= 0) {
      toast.error("Nao foi possivel calcular o corte. Use 'Reduzir qualidade'.");
      return;
    }
    setTrimStart(0);
    setTrimEnd(cap);
    setStage("trim_quality_ui");
  };

  const handleApplyTrimQuality = () => {
    const span = trimEnd - trimStart;
    if (span < 1) {
      toast.error("Selecione um intervalo maior");
      return;
    }
    if (span > maxSecondsKeepQuality) {
      toast.error(`Maximo mantendo qualidade: ${fmtSeconds(maxSecondsKeepQuality)}`);
      return;
    }
    runTrimQuality(trimStart, trimEnd);
  };

  const handleApplyTrimCompress = () => {
    const span = trimEnd - trimStart;
    if (span < 1) {
      toast.error("Selecione um intervalo maior");
      return;
    }
    if (span > MAX_TRIMMED_SECONDS) {
      toast.error(`Intervalo maximo: ${fmtSeconds(MAX_TRIMMED_SECONDS)}`);
      return;
    }
    runPass("720p", { start: trimStart, end: trimEnd });
  };

  const isProcessing = stage === "compressing_720p"
    || stage === "compressing_480p"
    || stage === "compressing_trimmed"
    || stage === "trimming_quality";

  const progressLabel =
    stage === "compressing_720p" ? "Reduzindo qualidade (720p)..."
    : stage === "compressing_480p" ? "Reduzindo mais (480p)..."
    : stage === "compressing_trimmed" ? "Aplicando corte + compressao..."
    : stage === "trimming_quality" ? "Cortando (sem perder qualidade)..."
    : "";

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) handleCancel();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileVideo className="h-5 w-5" />
            Preparando video para envio
          </DialogTitle>
          <DialogDescription>
            Video excede 30MB (limite do WhatsApp). Escolha como enviar.
          </DialogDescription>
        </DialogHeader>

        {file && (
          <div className="rounded-md border bg-muted/30 p-3 text-sm flex items-center gap-3">
            <FileVideo className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {fmtBytes(file.size)}
                {duration > 0 && <> · {fmtSeconds(duration)}</>}
              </p>
            </div>
          </div>
        )}

        {stage === "loading_duration" && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Analisando video...
          </div>
        )}

        {stage === "choose_method" && (
          <div className="space-y-3 py-2">
            <button
              type="button"
              onClick={handleChooseTrimQuality}
              disabled={maxSecondsKeepQuality < 1}
              className="w-full rounded-lg border-2 p-4 text-left hover:border-primary hover:bg-primary/5 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="flex items-start gap-3">
                <Scissors className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">Cortar mantendo qualidade original</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Seleciona um trecho do video. Sem recompressao — qualidade intacta.
                    Rapido (segundos).
                  </p>
                  <p className="text-xs mt-1.5">
                    Tamanho maximo: <strong>{fmtSeconds(maxSecondsKeepQuality)}</strong>
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => runPass("720p")}
              className="w-full rounded-lg border-2 p-4 text-left hover:border-primary hover:bg-primary/5 transition"
            >
              <div className="flex items-start gap-3">
                <Gauge className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">Reduzir qualidade (video inteiro)</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Recomprime pra 720p H.264. Qualidade menor mas envia o video completo.
                    Mais lento (~1x a duracao do video).
                  </p>
                  {duration > MAX_TRIMMED_SECONDS && (
                    <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Pode precisar de corte extra apos compressao
                    </p>
                  )}
                </div>
              </div>
            </button>
          </div>
        )}

        {isProcessing && (
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>{progressLabel}</span>
            </div>
            <Progress value={Math.round(progress * 100)} />
            <p className="text-xs text-muted-foreground text-right">
              {Math.round(progress * 100)}%
            </p>
            <p className="text-xs text-muted-foreground">
              Processamento roda no seu navegador — nenhum dado sai da maquina.
            </p>
          </div>
        )}

        {(stage === "trim_quality_ui" || stage === "trim_compress_ui") && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              {stage === "trim_quality_ui"
                ? `Selecione um trecho de no maximo ${fmtSeconds(maxSecondsKeepQuality)} pra manter a qualidade original.`
                : `Video ainda ficou grande apos compressao. Selecione um trecho de no maximo ${fmtSeconds(MAX_TRIMMED_SECONDS)}.`}
            </p>

            {previewUrl && (
              <video
                ref={previewRef}
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                className="w-full max-h-[250px] rounded-md bg-black"
              />
            )}

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                  <Label>Inicio: {fmtSeconds(trimStart)}</Label>
                  <Label>Fim: {fmtSeconds(trimEnd)}</Label>
                </div>
                <Slider
                  min={0}
                  max={Math.max(1, Math.ceil(duration))}
                  step={1}
                  value={[trimStart, trimEnd]}
                  onValueChange={(vals) => {
                    const [s, e] = vals;
                    setTrimStart(s);
                    setTrimEnd(e);
                    if (previewRef.current) previewRef.current.currentTime = s;
                  }}
                />
                {(() => {
                  const cap = stage === "trim_quality_ui" ? maxSecondsKeepQuality : MAX_TRIMMED_SECONDS;
                  const span = trimEnd - trimStart;
                  return (
                    <p className="text-xs text-muted-foreground mt-1.5">
                      Duracao selecionada: <strong>{fmtSeconds(span)}</strong> (max: {fmtSeconds(cap)})
                      {span > cap && (
                        <span className="text-destructive"> — excede o limite</span>
                      )}
                    </p>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {stage === "error" && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
            <p className="font-medium text-destructive">Falha ao processar video</p>
            <p className="text-xs text-muted-foreground mt-1">{error}</p>
            <p className="text-xs text-muted-foreground mt-2">
              Tente gravar em qualidade menor no celular antes de enviar.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel} className="gap-1.5">
            <X className="h-4 w-4" />
            Cancelar
          </Button>
          {stage === "trim_quality_ui" && (
            <Button onClick={handleApplyTrimQuality} className="gap-1.5">
              <Scissors className="h-4 w-4" />
              Aplicar corte (manter qualidade)
            </Button>
          )}
          {stage === "trim_compress_ui" && (
            <Button onClick={handleApplyTrimCompress} className="gap-1.5">
              <Scissors className="h-4 w-4" />
              Aplicar corte + compressao
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VideoCompressionDialog;
