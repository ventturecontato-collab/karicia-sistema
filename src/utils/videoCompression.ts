// Compressao client-side de video via FFmpeg.wasm.
// Single-thread (nao exige COOP/COEP). Lazy-load ffmpeg-core do CDN na
// primeira chamada — cache do browser preserva pra proximas.

import { FFmpeg, type LogEvent, type ProgressEvent } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

export type CompressionPreset = "720p" | "480p";

export interface CompressOptions {
  preset: CompressionPreset;
  /** start em segundos (opcional, pra trim) */
  trimStart?: number;
  /** end em segundos (opcional, pra trim) */
  trimEnd?: number;
  /** callback de progresso 0..1 */
  onProgress?: (pct: number) => void;
  /** callback de log bruto do ffmpeg (debug) */
  onLog?: (msg: string) => void;
  signal?: AbortSignal;
}

const CORE_VERSION = "0.12.6";
const CORE_BASE = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd`;

let ffmpegInstance: FFmpeg | null = null;
let loadingPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const ff = new FFmpeg();
    await ff.load({
      coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, "application/wasm"),
    });
    ffmpegInstance = ff;
    return ff;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

function presetArgs(preset: CompressionPreset): string[] {
  if (preset === "480p") {
    return [
      "-c:v", "libx264",
      "-preset", "fast",
      "-crf", "30",
      "-vf", "scale=-2:480",
      "-b:v", "500k",
      "-maxrate", "700k",
      "-bufsize", "1000k",
      "-c:a", "aac",
      "-b:a", "96k",
      "-movflags", "+faststart",
    ];
  }
  // 720p default
  return [
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "28",
    "-vf", "scale=-2:720",
    "-b:v", "800k",
    "-maxrate", "1000k",
    "-bufsize", "1500k",
    "-c:a", "aac",
    "-b:a", "128k",
    "-movflags", "+faststart",
  ];
}

/**
 * Comprime (e opcionalmente corta) um video usando FFmpeg.wasm.
 * Retorna um novo File .mp4 pronto pra envio.
 */
export async function compressVideo(
  file: File,
  opts: CompressOptions,
): Promise<File> {
  const { preset, trimStart, trimEnd, onProgress, onLog, signal } = opts;
  const ff = await getFFmpeg();

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const inputName = "input.bin";
  const outputName = "output.mp4";

  // Attach handlers de log/progresso so pra essa execucao (detach no finally).
  const logHandler = (evt: LogEvent) => onLog?.(evt.message);
  const progressHandler = (evt: ProgressEvent) => {
    if (onProgress) onProgress(Math.min(1, Math.max(0, evt.progress)));
  };
  if (onLog) ff.on("log", logHandler);
  ff.on("progress", progressHandler);

  try {
    // Escreve arquivo de entrada no FS virtual
    await ff.writeFile(inputName, await fetchFile(file));

    // Monta args: trim (se presente) vai ANTES do input por eficiencia (seek rapido)
    const args: string[] = [];
    if (typeof trimStart === "number" && trimStart > 0) {
      args.push("-ss", trimStart.toFixed(3));
    }
    args.push("-i", inputName);
    if (typeof trimEnd === "number" && trimEnd > 0) {
      const duration = (trimEnd - (trimStart ?? 0)).toFixed(3);
      args.push("-t", duration);
    }
    args.push(...presetArgs(preset));
    args.push(outputName);

    // O proprio ff.exec aceita `signal` — cancela de forma limpa
    const code = await ff.exec(args, undefined, signal ? { signal } : undefined);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    if (code !== 0) throw new Error(`FFmpeg encerrou com codigo ${code}`);

    const data = await ff.readFile(outputName);
    // Em binario (sem encoding), readFile retorna Uint8Array
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
    const blob = new Blob([bytes], { type: "video/mp4" });

    const originalName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${originalName}.mp4`, {
      type: "video/mp4",
      lastModified: Date.now(),
    });
  } finally {
    ff.off("progress", progressHandler);
    if (onLog) ff.off("log", logHandler);
    // Limpa FS virtual (libera memoria)
    try { await ff.deleteFile(inputName); } catch { /* ignore */ }
    try { await ff.deleteFile(outputName); } catch { /* ignore */ }
  }
}

/**
 * Retorna a duracao em segundos do video via HTMLVideoElement.
 * Usa blob URL, nao precisa do ffmpeg.
 */
export function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(video.duration || 0);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Nao foi possivel ler metadata do video"));
    };
    video.src = url;
  });
}

/** Max duracao (em segundos) que cabe em 30MB com Pass 1 (~116 KB/s) */
export const MAX_TRIMMED_SECONDS = Math.floor(30 * 1024 / 116);

/**
 * Trim SEM re-encode (`-c copy`) — preserva qualidade original.
 * MUITO mais rapido (segundos), mas o corte alinha na keyframe mais proxima
 * do start (desvio tipico <2s). Output em MP4 direto.
 */
export async function trimVideoKeepQuality(
  file: File,
  trimStart: number,
  trimEnd: number,
  opts: { onProgress?: (pct: number) => void; signal?: AbortSignal; onLog?: (msg: string) => void } = {},
): Promise<File> {
  const { onProgress, signal, onLog } = opts;
  const ff = await getFFmpeg();

  if (signal?.aborted) throw new DOMException("aborted", "AbortError");

  const inputName = "input.bin";
  const outputName = "trimmed.mp4";
  const duration = Math.max(0.1, trimEnd - trimStart);

  const logHandler = (evt: LogEvent) => onLog?.(evt.message);
  const progressHandler = (evt: ProgressEvent) => {
    if (onProgress) onProgress(Math.min(1, Math.max(0, evt.progress)));
  };
  if (onLog) ff.on("log", logHandler);
  ff.on("progress", progressHandler);

  try {
    await ff.writeFile(inputName, await fetchFile(file));

    // -ss antes de -i = seek rapido por keyframe (pode desviar alguns frames)
    // -c copy = sem re-encode, preserva qualidade original
    // -avoid_negative_ts make_zero = corrige timestamps apos seek
    // -movflags +faststart = moov no inicio (preview rapido no WhatsApp)
    const args = [
      "-ss", trimStart.toFixed(3),
      "-i", inputName,
      "-t", duration.toFixed(3),
      "-c", "copy",
      "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart",
      outputName,
    ];

    const code = await ff.exec(args, undefined, signal ? { signal } : undefined);
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    if (code !== 0) throw new Error(`FFmpeg (trim) encerrou com codigo ${code}`);

    const data = await ff.readFile(outputName);
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
    const blob = new Blob([bytes], { type: "video/mp4" });

    const originalName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${originalName}-cortado.mp4`, {
      type: "video/mp4",
      lastModified: Date.now(),
    });
  } finally {
    ff.off("progress", progressHandler);
    if (onLog) ff.off("log", logHandler);
    try { await ff.deleteFile(inputName); } catch { /* ignore */ }
    try { await ff.deleteFile(outputName); } catch { /* ignore */ }
  }
}

/**
 * Calcula duracao maxima (seg) que cabe em targetBytes preservando bitrate
 * original. Aplica margem de 10% pra cobrir overhead (MOOV, faststart etc).
 */
export function maxTrimForQualityPreserving(
  fileSize: number,
  durationSec: number,
  targetBytes: number = 30 * 1024 * 1024,
): number {
  if (durationSec <= 0 || fileSize <= 0) return 0;
  const bytesPerSec = fileSize / durationSec;
  if (bytesPerSec <= 0) return 0;
  return Math.max(1, Math.floor((targetBytes * 0.9) / bytesPerSec));
}

/** Check de suporte no browser */
export function supportsVideoCompression(): boolean {
  return typeof WebAssembly !== "undefined";
}
