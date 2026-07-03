import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { LeadRow } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";

interface Props {
  leads: LeadRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  search?: string;
  onSearch?: (search: string) => void;
  channelFilter?: "all" | "whatsapp" | "manual";
  onChannelFilter?: (filter: "all" | "whatsapp" | "manual") => void;
  snippets?: Map<string, string>;
}

function highlightTerm(text: string, term: string) {
  if (!term) return text;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-200 dark:bg-yellow-800 rounded-sm px-0.5">{text.slice(idx, idx + term.length)}</mark>
      {text.slice(idx + term.length)}
    </>
  );
}

const ConversationList = ({ leads, selectedId, onSelect, search: externalSearch, onSearch, channelFilter = "all", onChannelFilter, snippets }: Props) => {
  const [localSearch, setLocalSearch] = useState("");
  const search = externalSearch ?? localSearch;
  const handleSearchChange = onSearch ?? setLocalSearch;

  // When search is handled externally (server-side via RPC), leads are already filtered
  // Only apply client-side channel filter
  const filtered = (onSearch ? leads : leads.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.phone?.includes(search)
  )).filter((l) => {
    if (channelFilter === "whatsapp") return l.source === "whatsapp" || l.phone;
    if (channelFilter === "manual") return l.source !== "whatsapp" && !l.phone;
    return true;
  });

  return (
    <div className="flex h-full flex-col border-r">
      <div className="border-b p-3">
        <h3 className="mb-2 text-sm font-semibold">Conversas</h3>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Buscar conversa ou mensagem..."
            className="pl-8 h-8 text-sm"
          />
        </div>
        {onChannelFilter && (
          <div className="flex gap-1 mt-2">
            {(["all", "whatsapp", "manual"] as const).map((f) => (
              <button
                key={f}
                onClick={() => onChannelFilter(f)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] transition-colors ${
                  channelFilter === f
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/50 text-muted-foreground hover:bg-accent"
                }`}
              >
                {f === "all" ? "Todas" : f === "whatsapp" ? "WhatsApp" : "Manual"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.map((lead) => (
          <div
            key={lead.id}
            onClick={() => onSelect(lead.id)}
            className={`flex cursor-pointer items-start gap-3 px-3 py-3 transition-colors hover:bg-muted/50 ${
              selectedId === lead.id ? "bg-primary/5" : ""
            }`}
          >
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {lead.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="truncate text-sm font-medium">{lead.name}</p>
                  {lead.source === "whatsapp" && (
                    <MessageSquare className="h-3 w-3 text-emerald-500 shrink-0" />
                  )}
                </div>
                {lead.unread_messages > 0 && (
                  <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px]">
                    {lead.unread_messages}
                  </Badge>
                )}
              </div>
              {snippets?.get(lead.id) ? (
                <p className="truncate text-xs text-muted-foreground italic">
                  "...{highlightTerm(snippets.get(lead.id)!, search)}..."
                </p>
              ) : (
                <p className="truncate text-xs text-muted-foreground">{formatPhoneDisplay(lead.phone)}</p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {formatDistanceToNow(new Date(lead.last_interaction_at), { addSuffix: true, locale: ptBR })}
              </p>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">Nenhuma conversa</p>
        )}
      </div>
    </div>
  );
};

export default ConversationList;
