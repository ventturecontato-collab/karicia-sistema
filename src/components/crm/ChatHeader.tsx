import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, X, User, StickyNote, Bot, UserRound, Pencil } from "lucide-react";
import { usePipelineStages, useUpdateLead, type LeadRow } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";
import { useIsMobile } from "@/hooks/use-mobile";

interface Props {
  lead: LeadRow;
  onClose: () => void;
  onStageChange: (stage: string) => void;
  onToggleAI: (enabled: boolean) => void;
  onViewProfile: () => void;
  onAddNote: () => void;
}

const ChatHeader = ({ lead, onClose, onStageChange, onToggleAI, onViewProfile, onAddNote }: Props) => {
  const { data: stages = [] } = usePipelineStages(lead.pipeline_id);
  const isMobile = useIsMobile();
  const updateLead = useUpdateLead();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  const commitName = () => {
    const next = nameInput.trim();
    if (next && next !== lead.name) {
      updateLead.mutate({ id: lead.id, name: next });
    }
    setEditingName(false);
  };

  const initials = lead.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="surface-glass-strong sticky top-0 z-20 border-b border-border/50">
      {/* Row 1: Lead info + close */}
      <div className="flex items-center gap-3 px-4 py-3">
        {isMobile && (
          <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0 -ml-2">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <Avatar className="h-9 w-9 shrink-0">
          {lead.profile_picture_url && (
            <AvatarImage src={lead.profile_picture_url} alt={lead.name} />
          )}
          <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          {editingName ? (
            <Input
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") setEditingName(false);
              }}
              className="h-7 text-sm font-semibold px-1.5"
              placeholder="Nome do lead"
            />
          ) : (
            <div className="flex items-center gap-1.5 group/name">
              <p className="heading-card truncate">{lead.name}</p>
              <button
                type="button"
                onClick={() => { setNameInput(lead.name); setEditingName(true); }}
                className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-primary/10 hover:text-primary group-hover/name:opacity-100"
                title="Editar nome"
              >
                <Pencil className="h-3 w-3" />
              </button>
            </div>
          )}
          {lead.phone && (
            <a
              href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium tabular-nums text-muted-foreground hover:text-primary transition-colors"
            >
              {formatPhoneDisplay(lead.phone)}
            </a>
          )}
        </div>
        {!isMobile && (
          <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0">
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Row 2: Stage + AI toggle + actions */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <Select value={lead.stage || ""} onValueChange={onStageChange}>
          <SelectTrigger className="h-7 w-[160px] text-xs">
            <SelectValue placeholder="Stage" />
          </SelectTrigger>
          <SelectContent>
            {stages.map((s) => (
              <SelectItem key={s.id} value={s.name}>
                <div className="flex items-center gap-1.5">
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5 ml-auto">
          <div className="flex items-center gap-1">
            {lead.ai_enabled ? (
              <Bot className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <Label htmlFor="ai-toggle" className="text-[10px] text-muted-foreground cursor-pointer">
              {lead.ai_enabled ? "IA" : "Manual"}
            </Label>
            <Switch
              id="ai-toggle"
              checked={lead.ai_enabled}
              onCheckedChange={onToggleAI}
              className="scale-75"
            />
          </div>
        </div>

        <Button variant="ghost" size="sm" onClick={onViewProfile} className="h-7 gap-1 text-xs px-2">
          <User className="h-3 w-3" />
          Perfil
        </Button>
        <Button variant="ghost" size="sm" onClick={onAddNote} className="h-7 gap-1 text-xs px-2">
          <StickyNote className="h-3 w-3" />
          Nota
        </Button>
      </div>
    </div>
  );
};

export default ChatHeader;
