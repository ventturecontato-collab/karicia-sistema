import { useState, useEffect, useCallback, useRef, type DragEvent } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLeadById, useUpdateLead, useMoveLead, useAddNote, useSendMessage, useSendMedia, useReactToMessage, type LeadMessage } from "@/hooks/useLeads";
import { useToggleLeadAI } from "@/hooks/useAiWebhook";
import ForwardMessageDialog from "@/components/crm/ForwardMessageDialog";
import { useWhatsAppInstance } from "@/hooks/useWhatsApp";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import ChatHeader from "@/components/crm/ChatHeader";
import ChatMessages from "@/components/crm/ChatMessages";
import ChatInput from "@/components/crm/ChatInput";
import LeadProfileSidebar from "@/components/crm/LeadProfileSidebar";
import MediaPreviewDialog from "@/components/crm/MediaPreviewDialog";
import VideoCompressionDialog from "@/components/crm/VideoCompressionDialog";
import PlaybookPanel from "@/components/crm/PlaybookPanel";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BookOpen } from "lucide-react";
import type { PlaybookStepResponse } from "@/hooks/usePlaybook";

// Limites por tipo. WhatsApp aceita videos ate ~20MB comprimidos em pratica
// (um video de 2m49s baixado do WhatsApp pesa ~19MB); usamos 30MB pra dar
// margem. Imagem e documento ficam em 16MB (ja cobre tudo que precisa).
const MAX_BYTES_BY_TYPE: Record<"image" | "video" | "document", number> = {
  image: 16 * 1024 * 1024,
  video: 30 * 1024 * 1024,
  document: 16 * 1024 * 1024,
};

function classifyFile(file: File): "image" | "video" | "document" {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  // Alguns browsers deixam file.type vazio em drag-drop; fallback por extensao.
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (["mp4", "mov", "webm", "m4v", "3gp", "avi", "mkv"].includes(ext)) return "video";
  if (["jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "bmp"].includes(ext)) return "image";
  return "document";
}

const LeadChat = () => {
  const { leadId } = useParams<{ leadId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fromPipeline = searchParams.get("pipeline");
  const backToCrm = () => {
    const qs = fromPipeline ? `?pipeline=${fromPipeline}` : "";
    navigate(`/crm${qs}`);
  };
  const { data: lead = null, isLoading: leadLoading } = useLeadById(leadId);
  const isMobile = useIsMobile();

  const [showProfile, setShowProfile] = useState(false);
  const [showPlaybook, setShowPlaybook] = useState(false);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [replyingTo, setReplyingTo] = useState<LeadMessage | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<LeadMessage | null>(null);
  const [pendingMedia, setPendingMedia] = useState<{ file: File; type: "image" | "video" | "document"; caption?: string } | null>(null);
  const [compressingVideo, setCompressingVideo] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  // Injeção de texto no ChatInput vindo do PlaybookPanel (nonce-driven refire).
  const [pendingInsertText, setPendingInsertText] = useState<{ text: string; nonce: number } | null>(null);

  const updateLead = useUpdateLead();
  const toggleAI = useToggleLeadAI();
  const moveLead = useMoveLead();
  const addNote = useAddNote();
  const sendMessage = useSendMessage();
  const sendMedia = useSendMedia();
  const reactToMessage = useReactToMessage();
  const { data: waInstance } = useWhatsAppInstance();
  const waConnected = waInstance?.status === "connected";
  const chatChannel = !waConnected ? "no_whatsapp" as const
    : !lead?.phone ? "no_phone" as const
    : "whatsapp" as const;

  // Mark messages as read
  useEffect(() => {
    if (leadId && lead && lead.unread_messages > 0) {
      supabase.rpc("mark_messages_as_read", { p_lead_id: leadId }).then();
    }
  }, [leadId, lead?.unread_messages]);

  const handleStageChange = useCallback(
    (newStage: string) => {
      if (!lead) return;
      moveLead.mutate({ leadId: lead.id, fromStage: lead.stage || "", toStage: newStage });
    },
    [lead, moveLead]
  );

  const handleToggleAI = useCallback(
    (enabled: boolean) => {
      if (!lead) return;
      toggleAI.mutate({ leadId: lead.id, enabled }, {
        onSuccess: () => toast.success(enabled ? "IA ativada" : "IA desativada"),
      });
    },
    [lead, toggleAI]
  );

  const handleSendMessage = useCallback(
    (content: string) => {
      if (!lead) return;
      sendMessage.mutate({
        leadId: lead.id,
        content,
        phone: lead.phone,
        replyToMessageId: replyingTo?.id,
        replyToWhatsappId: replyingTo?.whatsapp_message_id || undefined,
      });
      setReplyingTo(null);
    },
    [lead, sendMessage, replyingTo]
  );

  const handleSendMedia = useCallback(
    (file: File, type: "audio" | "image" | "document" | "video", caption?: string) => {
      if (!lead?.phone) return;
      sendMedia.mutate({
        leadId: lead.id,
        phone: lead.phone,
        file,
        type,
        caption,
        replyToMessageId: replyingTo?.id,
        replyToWhatsappId: replyingTo?.whatsapp_message_id || undefined,
      });
      setReplyingTo(null);
    },
    [lead, sendMedia, replyingTo]
  );

  const handleReact = useCallback(
    (messageId: string, emoji: string, whatsappMessageId?: string | null) => {
      if (!lead) return;
      reactToMessage.mutate({
        messageId,
        emoji,
        whatsappMessageId,
        phone: lead.phone,
        leadId: lead.id,
      });
    },
    [lead, reactToMessage]
  );

  const handleAddNote = () => {
    if (!lead || !noteContent.trim()) return;
    addNote.mutate({ leadId: lead.id, content: noteContent.trim() });
    setNoteContent("");
    setShowNoteDialog(false);
  };

  // ── Drag-and-drop de arquivos sobre a area do chat ──
  const handleSelectedFile = useCallback((file: File) => {
    const mediaType = classifyFile(file);
    const maxBytes = MAX_BYTES_BY_TYPE[mediaType];

    // Video acima do limite → roteia pro compressor client-side (FFmpeg.wasm)
    // que tenta 720p, depois 480p, e se precisar pede corte manual.
    if (mediaType === "video" && file.size > maxBytes) {
      setCompressingVideo(file);
      return;
    }

    if (file.size > maxBytes) {
      const mb = (file.size / 1024 / 1024).toFixed(1);
      const limitMb = Math.round(maxBytes / 1024 / 1024);
      toast.error(`Arquivo muito grande (${mb}MB). Limite: ${limitMb}MB. Reduza o tamanho do arquivo antes de enviar.`);
      return;
    }
    setPendingMedia({ file, type: mediaType });
  }, []);

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    if (!e.dataTransfer?.types?.includes("Files")) return;
    dragCounter.current += 1;
    setIsDragging(true);
  };
  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    dragCounter.current = Math.max(0, dragCounter.current - 1);
    if (dragCounter.current === 0) setIsDragging(false);
  };
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleSelectedFile(file);
  };

  const handlePreviewSend = (file: File, caption: string) => {
    if (!pendingMedia) return;
    handleSendMedia(file, pendingMedia.type, caption);
    setPendingMedia(null);
  };

  // ── Playbook ────────────────────────────────────────────────────────────
  const handlePlaybookInsertText = useCallback((text: string) => {
    setPendingInsertText({ text, nonce: Date.now() });
    if (isMobile) setShowPlaybook(false);
  }, [isMobile]);

  const handlePlaybookSendMedia = useCallback(
    async (response: PlaybookStepResponse) => {
      if (!response.media_signed_url || !response.media_type) return;
      try {
        const res = await fetch(response.media_signed_url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const file = new File(
          [blob],
          response.media_filename ?? `playbook-media.${response.media_type === "image" ? "jpg" : response.media_type === "video" ? "mp4" : "bin"}`,
          { type: response.media_mimetype ?? blob.type ?? "application/octet-stream" },
        );
        setPendingMedia({ file, type: response.media_type, caption: response.body });
        if (isMobile) setShowPlaybook(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "erro desconhecido";
        toast.error(`Falha ao carregar mídia do playbook: ${msg}`);
      }
    },
    [isMobile],
  );

  if (leadLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Carregando conversa...</p>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <p className="text-sm text-muted-foreground">Conversa não encontrada</p>
        <Button variant="outline" onClick={() => backToCrm()}>Voltar ao Pipeline</Button>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-[calc(100vh-100px)] animate-fade-in">
        {/* Back button + Playbook toggle */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => backToCrm()} className="gap-1.5 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Pipeline
          </Button>
          <Button
            variant={showPlaybook ? "default" : "outline"}
            size="sm"
            onClick={() => setShowPlaybook((v) => !v)}
            className="gap-1.5"
            aria-pressed={showPlaybook}
          >
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">Playbook</span>
          </Button>
        </div>

        {/* Chat area */}
        <div className="flex flex-1 overflow-hidden rounded-xl border bg-card min-h-0">
          {/* Main chat */}
          <div
            className="relative flex flex-1 flex-col min-w-0"
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <ChatHeader
              lead={lead}
              onClose={() => backToCrm()}
              onStageChange={handleStageChange}
              onToggleAI={handleToggleAI}
              onViewProfile={() => setShowProfile(!showProfile)}
              onAddNote={() => setShowNoteDialog(true)}
            />
            <ChatMessages leadId={lead.id} leadName={lead.name} onReply={setReplyingTo} onReact={handleReact} onForward={setForwardingMessage} />
            <ChatInput
              onSend={handleSendMessage}
              onSendMedia={handleSendMedia}
              onSelectMedia={handleSelectedFile}
              isPending={sendMessage.isPending || sendMedia.isPending}
              channel={chatChannel}
              replyingTo={replyingTo}
              onCancelReply={() => setReplyingTo(null)}
              insertText={pendingInsertText}
            />

            {/* Overlay de drag */}
            {isDragging && (
              <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-primary/10 backdrop-blur-sm">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 ring-4 ring-primary/30">
                  <Plus className="h-8 w-8 text-primary" />
                </div>
                <p className="text-sm font-medium text-primary">Solte para anexar</p>
                <p className="text-xs text-muted-foreground">Imagem e documento ate 16MB · Video qualquer tamanho (compresso automatico)</p>
              </div>
            )}
          </div>

          {/* Playbook sidebar (desktop) — entre chat e profile */}
          {showPlaybook && !isMobile && (
            <div className="w-[320px] shrink-0 border-l animate-slide-in-right">
              <PlaybookPanel
                onInsertText={handlePlaybookInsertText}
                onSendMedia={handlePlaybookSendMedia}
                onClose={() => setShowPlaybook(false)}
              />
            </div>
          )}

          {/* Profile sidebar (desktop only) */}
          {showProfile && !isMobile && (
            <div className="w-[280px] shrink-0 border-l animate-slide-in-right">
              <LeadProfileSidebar lead={lead} onClose={() => setShowProfile(false)} />
            </div>
          )}
        </div>
      </div>

      {/* Profile as modal on mobile */}
      {showProfile && isMobile && (
        <Dialog open={showProfile} onOpenChange={setShowProfile}>
          <DialogContent className="max-h-[80vh] overflow-y-auto">
            <LeadProfileSidebar lead={lead} onClose={() => setShowProfile(false)} />
          </DialogContent>
        </Dialog>
      )}

      {/* Playbook as side sheet on mobile */}
      {isMobile && (
        <Sheet open={showPlaybook} onOpenChange={setShowPlaybook}>
          <SheetContent side="right" className="w-[88vw] max-w-[360px] p-0 sm:max-w-[400px]">
            <SheetTitle className="sr-only">Playbook</SheetTitle>
            <PlaybookPanel
              onInsertText={handlePlaybookInsertText}
              onSendMedia={handlePlaybookSendMedia}
              onClose={() => setShowPlaybook(false)}
            />
          </SheetContent>
        </Sheet>
      )}

      {/* Note dialog */}
      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Nota</DialogTitle>
          </DialogHeader>
          <Textarea value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="Escreva sua nota..." rows={4} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNoteDialog(false)}>Cancelar</Button>
            <Button onClick={handleAddNote} disabled={!noteContent.trim() || addNote.isPending}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Forward message dialog */}
      <ForwardMessageDialog message={forwardingMessage} onClose={() => setForwardingMessage(null)} />

      {/* Video compression dialog — aparece quando video > limite */}
      <VideoCompressionDialog
        file={compressingVideo}
        onCompressed={(out) => {
          setCompressingVideo(null);
          setPendingMedia({ file: out, type: "video" });
        }}
        onCancel={() => setCompressingVideo(null)}
      />

      {/* Media preview + caption dialog (drag-drop, paperclip, ou playbook) */}
      <MediaPreviewDialog
        file={pendingMedia?.file ?? null}
        type={pendingMedia?.type ?? "image"}
        initialCaption={pendingMedia?.caption}
        onSend={handlePreviewSend}
        onCancel={() => setPendingMedia(null)}
      />
    </>
  );
};

export default LeadChat;
