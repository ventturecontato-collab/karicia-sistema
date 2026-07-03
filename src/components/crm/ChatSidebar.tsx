import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUpdateLead, useMoveLead, useAddNote, useSendMessage, useSendMedia, type LeadRow, type LeadMessage } from "@/hooks/useLeads";
import { useWhatsAppInstance } from "@/hooks/useWhatsApp";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import ChatHeader from "./ChatHeader";
import ChatMessages from "./ChatMessages";
import ChatInput from "./ChatInput";
import LeadProfileSidebar from "./LeadProfileSidebar";
import ForwardMessageDialog from "./ForwardMessageDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  isOpen: boolean;
  lead: LeadRow | null;
  onClose: () => void;
}

const ChatSidebar = ({ isOpen, lead, onClose }: Props) => {
  const [showProfile, setShowProfile] = useState(false);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [forwardingMessage, setForwardingMessage] = useState<LeadMessage | null>(null);
  const isMobile = useIsMobile();

  const updateLead = useUpdateLead();
  const moveLead = useMoveLead();
  const addNote = useAddNote();
  const sendMessage = useSendMessage();
  const sendMedia = useSendMedia();
  const { data: waInstance } = useWhatsAppInstance();
  const waConnected = waInstance?.status === "connected";
  const chatChannel = !waConnected ? "no_whatsapp" as const
    : !lead?.phone ? "no_phone" as const
    : "whatsapp" as const;

  // Mark messages as read when chat opens
  useEffect(() => {
    if (isOpen && lead?.id && lead.unread_messages > 0) {
      supabase.rpc("mark_messages_as_read", { p_lead_id: lead.id }).then();
    }
  }, [isOpen, lead?.id, lead?.unread_messages]);

  // ESC to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handler);
      return () => document.removeEventListener("keydown", handler);
    }
  }, [isOpen, onClose]);

  const handleStageChange = useCallback(
    (newStage: string) => {
      if (!lead) return;
      moveLead.mutate({
        leadId: lead.id,
        fromStage: lead.stage || "",
        toStage: newStage,
      });
    },
    [lead, moveLead]
  );

  const handleToggleAI = useCallback(
    (enabled: boolean) => {
      if (!lead) return;
      updateLead.mutate({ id: lead.id, ai_enabled: enabled } as any);
      toast.success(enabled ? "IA ativada" : "IA desativada");
    },
    [lead, updateLead]
  );

  const handleSendMessage = useCallback(
    (content: string) => {
      if (!lead) return;
      sendMessage.mutate({ leadId: lead.id, content, phone: lead.phone });
    },
    [lead, sendMessage]
  );

  const handleSendMedia = useCallback(
    (file: File, type: "audio" | "image" | "document" | "video", caption?: string) => {
      if (!lead?.phone) return;
      sendMedia.mutate({ leadId: lead.id, phone: lead.phone, file, type, caption });
    },
    [lead, sendMedia]
  );

  const handleAddNote = () => {
    if (!lead || !noteContent.trim()) return;
    addNote.mutate({ leadId: lead.id, content: noteContent.trim() });
    setNoteContent("");
    setShowNoteDialog(false);
  };

  if (!lead) return null;

  return (
    <>
      <div
        className={`flex h-full transition-all duration-300 ease-in-out ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Chat panel */}
        <div className="flex flex-1 flex-col min-w-0">
          <ChatHeader
            lead={lead}
            onClose={onClose}
            onStageChange={handleStageChange}
            onToggleAI={handleToggleAI}
            onViewProfile={() => setShowProfile(!showProfile)}
            onAddNote={() => setShowNoteDialog(true)}
          />
          <ChatMessages leadId={lead.id} leadName={lead.name} onForward={setForwardingMessage} />
          <ChatInput
            onSend={handleSendMessage}
            onSendMedia={handleSendMedia}
            isPending={sendMessage.isPending || sendMedia.isPending}
            channel={chatChannel}
          />
        </div>

        {/* Profile sidebar (desktop only) */}
        {showProfile && !isMobile && (
          <div className="w-[260px] shrink-0 animate-slide-in-right">
            <LeadProfileSidebar lead={lead} onClose={() => setShowProfile(false)} />
          </div>
        )}
      </div>

      {/* Profile as modal on mobile */}
      {showProfile && isMobile && (
        <Dialog open={showProfile} onOpenChange={setShowProfile}>
          <DialogContent className="max-h-[80vh] overflow-y-auto">
            <LeadProfileSidebar lead={lead} onClose={() => setShowProfile(false)} />
          </DialogContent>
        </Dialog>
      )}

      {/* Note dialog */}
      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Nota</DialogTitle>
          </DialogHeader>
          <Textarea
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="Escreva sua nota..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNoteDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAddNote} disabled={!noteContent.trim() || addNote.isPending}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Forward message dialog */}
      <ForwardMessageDialog message={forwardingMessage} onClose={() => setForwardingMessage(null)} />
    </>
  );
};

export default ChatSidebar;
