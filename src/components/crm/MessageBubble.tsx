import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Bot, Check, CheckCheck, Download, FileText, Forward, ImageIcon, MessageSquare, Mic, Reply, Smile } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import type { LeadMessage, MessageReaction } from "@/hooks/useLeads";
import { resolveStorageUrl } from "@/lib/storageUrl";
import { downloadMedia } from "@/lib/downloadMedia";
import { cn } from "@/lib/utils";

interface Props {
  message: LeadMessage;
  reactions?: MessageReaction[];
  replyToMessage?: LeadMessage | null;
  onReply?: (message: LeadMessage) => void;
  onForward?: (message: LeadMessage) => void;
  onReact?: (messageId: string, emoji: string) => void;
  senderAvatarUrl?: string | null;
  senderName?: string;
  /** Nome do lead (para nomear o arquivo no download). */
  leadName?: string;
}

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const statusIcons: Record<string, typeof Check> = {
  sent: Check,
  delivered: CheckCheck,
  read: CheckCheck,
};

const MessageBubble = ({ message, reactions = [], replyToMessage, onReply, onForward, onReact, senderAvatarUrl, senderName, leadName }: Props) => {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<string | null>(message.media_url);
  const isOutbound = message.direction === "outbound";
  const StatusIcon = statusIcons[message.status] || Check;

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!mediaUrl) return;
    void downloadMedia({
      url: mediaUrl,
      messageType: message.message_type,
      baseName: leadName,
      timestamp: message.created_at,
      originalFilename: message.message_type === "document" ? message.content : null,
    });
  };

  const renderDownloadButton = (variant: "overlay" | "inline" = "overlay") => {
    if (!mediaUrl) return null;
    if (variant === "inline") {
      return (
        <button
          type="button"
          onClick={handleDownload}
          aria-label="Baixar"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={handleDownload}
        aria-label="Baixar mídia"
        className={cn(
          "absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full",
          "bg-black/55 text-white backdrop-blur-md shadow-md",
          "opacity-0 transition-opacity duration-150",
          "hover:bg-black/75 sm:group-hover/media:opacity-100",
          // Mobile: sempre visível
          "max-sm:opacity-100",
          "focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
        )}
      >
        <Download className="h-3.5 w-3.5" />
      </button>
    );
  };

  // Se media_url for do bucket privado (public URL antiga ou recem-uploadada),
  // gera signed URL valida de 24h. URLs externas (uazapi/cdn) passam direto.
  useEffect(() => {
    let cancelled = false;
    if (!message.media_url) {
      setMediaUrl(null);
      return;
    }
    setMediaUrl(message.media_url);
    resolveStorageUrl(message.media_url).then((url) => {
      if (!cancelled) setMediaUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [message.media_url]);

  // Group reactions by emoji
  const reactionGroups = reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});

  const renderContent = () => {
    // Fallback generico quando o tipo e de midia mas media_url nao esta disponivel
    // (Storage falhou no envio ou webhook nao conseguiu persistir). Evita renderizar
    // player vazio ou area em branco — mostra placeholder claro.
    const mediaTypes = ["audio", "image", "video", "document"];
    if (mediaTypes.includes(message.message_type) && !mediaUrl) {
      const label = message.message_type === "audio" ? "Audio" :
                    message.message_type === "image" ? "Imagem" :
                    message.message_type === "video" ? "Video" : "Documento";
      return (
        <div className="flex items-center gap-2 text-xs text-muted-foreground italic py-1">
          <FileText className="h-3.5 w-3.5" />
          <span>{label} enviado (sem preview disponivel)</span>
        </div>
      );
    }

    if (message.message_type === "audio" && mediaUrl) {
      return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            {isOutbound ? (
              <Avatar className="h-8 w-8 shrink-0">
                {senderAvatarUrl && <AvatarImage src={senderAvatarUrl} alt={senderName || "Você"} />}
                <AvatarFallback className="bg-emerald-500 text-white text-xs font-semibold">
                  {senderName?.charAt(0)?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
            ) : (
              <Mic className="h-4 w-4 text-emerald-500 shrink-0" />
            )}
            <audio controls src={mediaUrl} className="max-w-[240px] h-8" />
            {renderDownloadButton("inline")}
          </div>
          {message.content && !message.content.startsWith("Audio (") && !message.content.startsWith("Audio enviado") && (
            <p className="text-xs text-muted-foreground italic">{message.content}</p>
          )}
        </div>
      );
    }

    if (message.message_type === "image" && mediaUrl) {
      return (
        <div className="space-y-1">
          <div className="group/media relative inline-block">
            <img
              src={mediaUrl}
              alt="Imagem"
              className="max-w-[240px] rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
              onClick={() => window.open(mediaUrl, "_blank")}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                const fallback = (e.target as HTMLImageElement).nextElementSibling;
                if (fallback) (fallback as HTMLElement).style.display = "flex";
              }}
            />
            {renderDownloadButton("overlay")}
          </div>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground py-2">
            <ImageIcon className="h-4 w-4" />
            <span>Imagem não disponível</span>
          </div>
          {message.content && message.content !== "Imagem" && message.content !== "Imagem enviada" && (
            <p className="whitespace-pre-wrap">{message.content}</p>
          )}
        </div>
      );
    }

    if (message.message_type === "video" && mediaUrl) {
      return (
        <div className="space-y-1">
          <div className="group/media relative inline-block">
            <video
              src={mediaUrl}
              controls
              className="max-w-[240px] rounded-lg"
              preload="metadata"
            />
            {renderDownloadButton("overlay")}
          </div>
          {message.content && !message.content.startsWith("Video (") && message.content !== "Vídeo enviado" && (
            <p className="whitespace-pre-wrap">{message.content}</p>
          )}
        </div>
      );
    }

    if (message.message_type === "document" && mediaUrl) {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2 rounded-lg border bg-background/50 px-3 py-2 text-xs">
            <FileText className="h-5 w-5 text-blue-500 shrink-0" />
            <a
              href={mediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 flex-1 truncate hover:underline"
            >
              {message.content || "Documento"}
            </a>
            {renderDownloadButton("inline")}
          </div>
        </div>
      );
    }

    return <p className="whitespace-pre-wrap">{message.content}</p>;
  };

  return (
    <div className={`flex ${isOutbound ? "justify-end" : "justify-start"}`}>
      <div className={`group relative max-w-[75%] ${isOutbound ? "items-end" : "items-start"}`}>
        {/* Hover action bar */}
        {(onReply || onForward || onReact) && (
          <div
            className={`absolute -top-3 ${isOutbound ? "left-0 -translate-x-full pr-1" : "right-0 translate-x-full pl-1"} z-10 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity`}
          >
            {onReply && (
              <button
                onClick={() => onReply(message)}
                className="rounded-full p-1 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                title="Responder"
              >
                <Reply className="h-3.5 w-3.5" />
              </button>
            )}
            {onForward && (
              <button
                onClick={() => onForward(message)}
                className="rounded-full p-1 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                title="Encaminhar"
              >
                <Forward className="h-3.5 w-3.5" />
              </button>
            )}
            {onReact && (
              <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                <PopoverTrigger asChild>
                  <button
                    className="rounded-full p-1 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Reagir"
                  >
                    <Smile className="h-3.5 w-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-1.5" side={isOutbound ? "left" : "right"} align="start">
                  <div className="flex gap-1">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          onReact(message.id, emoji);
                          setEmojiOpen(false);
                        }}
                        className="hover:bg-muted rounded-md p-1 text-lg transition-colors"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )}
          </div>
        )}

        {/* Bubble */}
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
            isOutbound
              ? "bg-gradient-to-br from-emerald-500/15 to-emerald-500/5 text-emerald-900 ring-1 ring-emerald-500/20 dark:from-emerald-400/15 dark:to-emerald-400/5 dark:text-emerald-100 dark:ring-emerald-400/20"
              : "bg-card border border-border/60 text-card-foreground"
          }`}
        >
          {/* AI badge */}
          {message.is_ai_generated && (
            <div className="mb-1 flex items-center gap-1 text-[10px] text-muted-foreground">
              <Bot className="h-3 w-3" /> IA
            </div>
          )}

          {/* Forwarded badge */}
          {message.forwarded_from_message_id && (
            <div className="mb-1 flex items-center gap-1 text-[10px] text-muted-foreground italic">
              <Forward className="h-3 w-3" /> Encaminhada
            </div>
          )}

          {/* Reply preview (quoted message) */}
          {replyToMessage && (
            <div className="mb-1.5 border-l-2 border-emerald-500 pl-2 py-0.5 rounded-r-md bg-black/5 dark:bg-white/5">
              <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                {replyToMessage.direction === "outbound" ? "Você" : "Lead"}
              </p>
              <p className="text-xs text-muted-foreground line-clamp-2">{replyToMessage.content}</p>
            </div>
          )}

          {renderContent()}

          {/* Timestamp + status */}
          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums text-muted-foreground">
            {message.channel === "whatsapp" && (
              <MessageSquare className="h-3 w-3 text-emerald-500" />
            )}
            <span>{format(new Date(message.created_at), "HH:mm")}</span>
            {isOutbound && <StatusIcon className={`h-3 w-3 ${message.status === "read" ? "text-blue-500" : ""}`} />}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className={`flex gap-0.5 mt-0.5 ${isOutbound ? "justify-end" : "justify-start"}`}>
            {Object.entries(reactionGroups).map(([emoji, count]) => (
              <span
                key={emoji}
                className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-xs border"
              >
                {emoji}
                {count > 1 && <span className="text-[10px] text-muted-foreground">{count}</span>}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
