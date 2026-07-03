import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2, MessageSquare, WifiOff, Phone, Mic, Square, Trash2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import type { LeadMessage } from "@/hooks/useLeads";

// Desde que passamos a mandar URL do Storage pro uazapi (em vez de base64),
// o limite nao e mais do Express/rede — e do que o WhatsApp aceita.
// Limites por tipo: video 30MB (WhatsApp aceita ~20MB comprimidos, damos folga),
// imagem e documento 16MB. Este fallback do ChatInput cobre o caso em que o
// componente e usado sem onSelectMedia (nao passa pelo dialog em LeadChat).
const MAX_BYTES_FALLBACK = 30 * 1024 * 1024;

interface Props {
  onSend: (content: string) => void;
  onSendMedia?: (file: File, type: "audio" | "image" | "document" | "video", caption?: string) => void;
  /** Se fornecida, paperclip chama esta em vez de onSendMedia direto
   *  (pra abrir o preview/caption dialog no LeadChat). */
  onSelectMedia?: (file: File) => void;
  disabled?: boolean;
  isPending?: boolean;
  channel?: "whatsapp" | "manual" | "no_whatsapp" | "no_phone";
  replyingTo?: LeadMessage | null;
  onCancelReply?: () => void;
  /** Injeção externa de texto (ex.: PlaybookPanel clicou numa response). Cada
   *  vez que `nonce` muda, o `text` é anexado ao input atual (com quebra de
   *  linha se já houver conteúdo) e o foco vai pro fim. */
  insertText?: { text: string; nonce: number } | null;
}

const quickReplies = ["Olá!", "Sim", "Não", "Obrigado(a)", "Vou verificar"];

const ChatInput = ({ onSend, onSendMedia, onSelectMedia, disabled, isPending, channel = "no_whatsapp", replyingTo, onCancelReply, insertText }: Props) => {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Injeção externa (PlaybookPanel): cada novo nonce anexa o texto e focar.
  // Refire-safe: se o usuário clicar 2x na mesma response, anexa 2x.
  useEffect(() => {
    if (!insertText) return;
    setText((prev) => {
      const t = insertText.text;
      if (!prev) return t;
      return prev.endsWith("\n") ? prev + t : `${prev}\n${t}`;
    });
    // Foco após o paint
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insertText?.nonce]);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isBlocked = channel === "no_whatsapp" || channel === "no_phone";

  const handleSend = () => {
    if (!text.trim() || disabled || isPending || isBlocked) return;
    onSend(text.trim());
    setText("");
    ref.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getPlaceholder = () => {
    if (channel === "no_whatsapp") return "Conecte o WhatsApp em Configuracoes para enviar mensagens";
    if (channel === "no_phone") return "Este lead nao tem numero de telefone cadastrado";
    return "Digite sua mensagem...";
  };

  // --- Audio Recording ---
  const startRecording = useCallback(async () => {
    if (!onSendMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Prefer ogg/opus, fallback to webm/opus
      const mimeType = MediaRecorder.isTypeSupported("audio/ogg; codecs=opus")
        ? "audio/ogg; codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm; codecs=opus")
          ? "audio/webm; codecs=opus"
          : "audio/webm";

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    } catch {
      // Permission denied or no mic
    }
  }, [onSendMedia]);

  const stopAndSend = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
      const ext = recorder.mimeType.includes("ogg") ? "ogg" : "webm";
      const file = new File([blob], `audio.${ext}`, { type: recorder.mimeType });
      onSendMedia?.(file, "audio");
      cleanup();
    };
    recorder.stop();
  }, [onSendMedia]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => cleanup();
      recorder.stop();
    } else {
      cleanup();
    }
  }, []);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    setIsRecording(false);
    setRecordingTime(0);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  // --- File Attachment ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Se ha onSelectMedia, delega pro parent (abre MediaPreviewDialog).
    // Fallback: envia direto como antes.
    if (onSelectMedia) {
      onSelectMedia(file);
    } else if (onSendMedia) {
      if (file.size > MAX_BYTES_FALLBACK) {
        const mb = (file.size / 1024 / 1024).toFixed(1);
        toast.error(`Arquivo muito grande (${mb}MB). Limite: 30MB.`);
        e.target.value = "";
        return;
      }
      if (file.type.startsWith("image/")) onSendMedia(file, "image");
      else if (file.type.startsWith("video/")) onSendMedia(file, "video");
      else onSendMedia(file, "document");
    }

    // Reset input so same file can be selected again
    e.target.value = "";
  };

  // --- Recording UI ---
  if (isRecording) {
    return (
      <div className="border-t bg-background">
        <div className="flex items-center gap-3 p-3">
          <Button
            size="icon"
            variant="ghost"
            onClick={cancelRecording}
            className="shrink-0 text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>

          <div className="flex flex-1 items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-medium text-red-600">{formatTime(recordingTime)}</span>
            <span className="text-xs text-muted-foreground">Gravando...</span>
          </div>

          <Button
            size="icon"
            onClick={stopAndSend}
            className="shrink-0 bg-emerald-600 hover:bg-emerald-700"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t bg-background">
      {/* Reply preview bar */}
      {replyingTo && (
        <div className="flex items-center gap-2 px-3 pt-2 pb-1">
          <div className="flex-1 border-l-2 border-emerald-500 pl-2 py-0.5 rounded-r-md bg-muted/50">
            <p className="text-[10px] font-medium text-emerald-600">
              {replyingTo.direction === "outbound" ? "Respondendo a você" : "Respondendo ao lead"}
            </p>
            <p className="text-xs text-muted-foreground truncate">{replyingTo.content}</p>
          </div>
          <button
            onClick={onCancelReply}
            className="shrink-0 rounded-full p-1 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Blocked state message */}
      {isBlocked && (
        <div className="flex items-center gap-2 px-3 pt-3 pb-1">
          {channel === "no_whatsapp" ? (
            <WifiOff className="h-4 w-4 text-amber-500 shrink-0" />
          ) : (
            <Phone className="h-4 w-4 text-amber-500 shrink-0" />
          )}
          <span className="text-xs text-amber-600">
            {channel === "no_whatsapp"
              ? "WhatsApp nao conectado. Va em Configuracoes > WhatsApp para conectar."
              : "Lead sem numero de telefone. Adicione um telefone no perfil do lead."}
          </span>
        </div>
      )}

      {/* Quick replies - only when WhatsApp is active */}
      {!isBlocked && (
        <div className="flex gap-1.5 overflow-x-auto px-3 pt-2 pb-1 scrollbar-none">
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => setText((prev) => (prev ? prev + " " + reply : reply))}
              className="shrink-0 rounded-full border bg-muted/50 px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      {/* Channel indicator + Input area */}
      <div className="flex items-end gap-2 p-3 pt-1">
        {channel === "whatsapp" && (
          <div className="flex items-center gap-1 mb-2 shrink-0">
            <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-[10px] text-emerald-600 font-medium">WhatsApp</span>
          </div>
        )}

        {/* Attach file button */}
        {!isBlocked && (onSendMedia || onSelectMedia) && (
          <>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isPending}
              className="shrink-0 mb-0.5"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip"
              onChange={handleFileSelect}
              className="hidden"
            />
          </>
        )}

        <Textarea
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={getPlaceholder()}
          rows={1}
          className="min-h-[40px] max-h-[120px] resize-none flex-1"
          disabled={disabled || isPending || isBlocked}
        />

        {/* Send or Mic button */}
        {text.trim() ? (
          <Button
            size="icon"
            onClick={handleSend}
            disabled={disabled || isPending || isBlocked}
            className="shrink-0"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        ) : !isBlocked && onSendMedia ? (
          <Button
            size="icon"
            variant="ghost"
            onClick={startRecording}
            disabled={disabled || isPending}
            className="shrink-0"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
        ) : (
          <Button
            size="icon"
            onClick={handleSend}
            disabled={!text.trim() || disabled || isPending || isBlocked}
            className="shrink-0"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ChatInput;
