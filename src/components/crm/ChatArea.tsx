import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, User } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";

import { useLeadMessages, useSendMessage, type LeadRow } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";
import { useAuth } from "@/hooks/useAuth";
import MessageBubble from "./MessageBubble";

interface Props {
  lead: LeadRow | null;
  onViewLead?: (id: string) => void;
}

const ChatArea = ({ lead, onViewLead }: Props) => {
  const { profile } = useAuth();
  const { data: messages = [] } = useLeadMessages(lead?.id);
  const sendMessage = useSendMessage();
  const [text, setText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const handleSend = () => {
    if (!lead || !text.trim()) return;
    sendMessage.mutate({ leadId: lead.id, content: text.trim() });
    setText("");
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!lead) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
        <Send className="h-10 w-10 mb-3 opacity-30" />
        <p className="text-sm">Selecione uma conversa para começar</p>
      </div>
    );
  }

  // Group by date
  const grouped: Record<string, typeof messages> = {};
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
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {lead.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate">{lead.name}</p>
          <p className="text-xs text-muted-foreground">{formatPhoneDisplay(lead.phone)}</p>
        </div>
        {onViewLead && (
          <Button variant="ghost" size="sm" onClick={() => onViewLead(lead.id)} className="gap-1 text-xs">
            <User className="h-3.5 w-3.5" /> Ver Lead
          </Button>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {Object.entries(grouped).map(([label, msgs]) => (
          <div key={label}>
            <div className="flex items-center justify-center my-3">
              <span className="rounded-full bg-muted px-3 py-0.5 text-[11px] text-muted-foreground">{label}</span>
            </div>
            <div className="space-y-2">
              {msgs.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  senderAvatarUrl={profile?.avatar_url}
                  senderName={profile?.full_name}
                />
              ))}
            </div>
          </div>
        ))}
        {messages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-8">Nenhuma mensagem ainda</p>
        )}
      </div>

      {/* Input */}
      <div className="flex items-end gap-2 border-t p-3">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Digite sua mensagem..."
          rows={1}
          className="min-h-[40px] max-h-[120px] resize-none flex-1"
        />
        <Button size="icon" onClick={handleSend} disabled={!text.trim() || sendMessage.isPending}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default ChatArea;
