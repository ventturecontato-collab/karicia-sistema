import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Search, FileText, ImageIcon, Mic, Video } from "lucide-react";
import { useLeads, useForwardMessage, type LeadMessage } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";

interface Props {
  message: LeadMessage | null;
  onClose: () => void;
}

const typeIcons: Record<string, typeof FileText> = {
  audio: Mic,
  image: ImageIcon,
  video: Video,
  document: FileText,
};

const ForwardMessageDialog = ({ message, onClose }: Props) => {
  const [search, setSearch] = useState("");
  const { data: result } = useLeads({ search: search || undefined, pageSize: 50 });
  const leads = result?.data ?? [];
  const forwardMessage = useForwardMessage();

  // Filter out the current lead (can't forward to self)
  const filteredLeads = leads.filter((l) => l.id !== message?.lead_id);

  const handleSelect = (leadId: string, phone: string | null) => {
    if (!message) return;
    forwardMessage.mutate({ message, targetLeadId: leadId, targetPhone: phone });
    onClose();
  };

  const TypeIcon = message ? typeIcons[message.message_type] : null;

  return (
    <Dialog open={!!message} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Encaminhar mensagem</DialogTitle>
        </DialogHeader>

        {/* Message preview */}
        {message && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-2">
              {TypeIcon && <TypeIcon className="h-4 w-4 text-muted-foreground shrink-0" />}
              <p className="text-sm text-muted-foreground truncate">
                {message.message_type === "text"
                  ? message.content.substring(0, 80) + (message.content.length > 80 ? "..." : "")
                  : message.content || `${message.message_type}`}
              </p>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lead..."
            className="pl-8 h-9 text-sm"
            autoFocus
          />
        </div>

        {/* Lead list */}
        <div className="max-h-[300px] overflow-y-auto -mx-1">
          {filteredLeads.map((lead) => (
            <button
              key={lead.id}
              onClick={() => handleSelect(lead.id, lead.phone)}
              disabled={forwardMessage.isPending}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
            >
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {lead.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{lead.name}</p>
                {lead.phone && (
                  <p className="truncate text-xs text-muted-foreground">{formatPhoneDisplay(lead.phone)}</p>
                )}
              </div>
            </button>
          ))}
          {filteredLeads.length === 0 && (
            <p className="py-6 text-center text-xs text-muted-foreground">
              {search ? "Nenhum lead encontrado" : "Nenhum lead disponível"}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ForwardMessageDialog;
