import { useRef, useEffect, useMemo } from "react";
import { format, isToday, isYesterday } from "date-fns";
import { Send } from "lucide-react";
import { useLeadMessages, useMessageReactions, type LeadMessage } from "@/hooks/useLeads";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import MessageBubble from "./MessageBubble";

interface Props {
  leadId: string | undefined;
  /** Nome do lead — usado para nomear arquivos no download de mídia. */
  leadName?: string;
  onReply?: (message: LeadMessage) => void;
  onForward?: (message: LeadMessage) => void;
  onReact?: (messageId: string, emoji: string, whatsappMessageId?: string | null) => void;
}

const ChatMessages = ({ leadId, leadName, onReply, onForward, onReact }: Props) => {
  const { profile } = useAuth();
  const { data: messages = [], isLoading } = useLeadMessages(leadId);
  const { data: reactions = [] } = useMessageReactions(leadId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  // Build maps for quick lookups
  const messageMap = useMemo(() => {
    const map = new Map<string, LeadMessage>();
    messages.forEach((msg) => map.set(msg.id, msg));
    return map;
  }, [messages]);

  const reactionsByMessage = useMemo(() => {
    const map = new Map<string, typeof reactions>();
    reactions.forEach((r) => {
      const existing = map.get(r.message_id) || [];
      existing.push(r);
      map.set(r.message_id, existing);
    });
    return map;
  }, [reactions]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  // Realtime subscriptions
  useEffect(() => {
    if (!leadId) return;

    const msgChannel = supabase
      .channel(`lead_${leadId}_messages`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "lead_messages",
          filter: `lead_id=eq.${leadId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["lead_messages", leadId] });
          qc.invalidateQueries({ queryKey: ["leads"] });
        }
      )
      .subscribe();

    const reactChannel = supabase
      .channel(`lead_${leadId}_reactions`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "message_reactions",
        },
        () => {
          qc.invalidateQueries({ queryKey: ["message_reactions", leadId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(reactChannel);
    };
  }, [leadId, qc]);

  const handleReact = (messageId: string, emoji: string) => {
    const msg = messageMap.get(messageId);
    onReact?.(messageId, emoji, msg?.whatsapp_message_id);
  };

  if (!leadId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-muted-foreground">
        <Send className="h-10 w-10 mb-3 opacity-30" />
        <p className="text-sm">Selecione um lead para conversar</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  // Group by date
  const grouped: Record<string, LeadMessage[]> = {};
  messages.forEach((msg) => {
    const d = new Date(msg.created_at);
    let label: string;
    if (isToday(d)) label = "Hoje";
    else if (isYesterday(d)) label = "Ontem";
    else label = format(d, "dd/MM/yyyy");
    if (!grouped[label]) grouped[label] = [];
    grouped[label].push(msg);
  });

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
      {Object.entries(grouped).map(([label, msgs]) => (
        <div key={label}>
          <div className="flex items-center justify-center my-3">
            <span className="rounded-full bg-muted px-3 py-0.5 text-[11px] text-muted-foreground">
              {label}
            </span>
          </div>
          <div className="space-y-2">
            {msgs.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                reactions={reactionsByMessage.get(msg.id)}
                replyToMessage={msg.reply_to_message_id ? messageMap.get(msg.reply_to_message_id) || null : null}
                onReply={onReply}
                onForward={onForward}
                onReact={handleReact}
                senderAvatarUrl={profile?.avatar_url}
                senderName={profile?.full_name}
                leadName={leadName}
              />
            ))}
          </div>
        </div>
      ))}
      {messages.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-8">
          Nenhuma mensagem ainda
        </p>
      )}
    </div>
  );
};

export default ChatMessages;
