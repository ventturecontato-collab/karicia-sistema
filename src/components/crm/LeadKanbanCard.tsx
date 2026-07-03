import { memo, useState, type DragEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowRightLeft, CheckCircle, DollarSign, Pencil, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { LeadRow, LastMessageInfo } from "@/hooks/useLeads";
import { useUpdateLead } from "@/hooks/useLeads";
import { formatPhoneDisplay } from "@/utils/formatters";
import { cn } from "@/lib/utils";
import { getScoreTier, getScoreRingClass } from "@/lib/leadScore";
import ScoreBadge from "@/components/crm/cards/ScoreBadge";
import PriorityDot from "@/components/crm/cards/PriorityDot";

interface Props {
  lead: LeadRow;
  isActive?: boolean;
  onLeadClick: (id: string) => void;
  onConvert: (id: string) => void;
  onMove?: (id: string) => void;
  snippet?: string;
  search?: string;
  lastMessage?: LastMessageInfo;
  /** Modo selecao em massa ativo. Quando true, clique no card toggla selecao em vez de abrir chat. */
  selectionMode?: boolean;
  isSelected?: boolean;
  /** Set completo de IDs selecionados — usado no onDragStart para mover varios. */
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

// Cores semanticas com suporte a dark mode (token/10 + ring sutil em vez de bg-100 hardcoded).
const sourceColors: Record<string, string> = {
  whatsapp: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/20",
  telefone: "bg-blue-500/10 text-blue-700 dark:text-blue-400 ring-1 ring-blue-500/20",
  site: "bg-purple-500/10 text-purple-700 dark:text-purple-400 ring-1 ring-purple-500/20",
  indicacao: "bg-orange-500/10 text-orange-700 dark:text-orange-400 ring-1 ring-orange-500/20",
  presencial: "bg-sky-500/10 text-sky-700 dark:text-sky-400 ring-1 ring-sky-500/20",
  redes_sociais: "bg-pink-500/10 text-pink-700 dark:text-pink-400 ring-1 ring-pink-500/20",
};

const getTimeBorderColor = (lastInteraction: string) => {
  const hours = (Date.now() - new Date(lastInteraction).getTime()) / (1000 * 60 * 60);
  if (hours < 24) return "border-l-emerald-500";
  if (hours < 72) return "border-l-amber-500";
  return "border-l-destructive";
};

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

const LeadKanbanCard = ({
  lead,
  isActive,
  onLeadClick,
  onConvert,
  onMove,
  snippet,
  search,
  lastMessage,
  selectionMode = false,
  isSelected = false,
  selectedIds,
  onToggleSelect,
}: Props) => {
  const [editingValue, setEditingValue] = useState(false);
  const [valueInput, setValueInput] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const updateLead = useUpdateLead();

  const commitName = () => {
    const next = nameInput.trim();
    if (next && next !== lead.name) {
      updateLead.mutate({ id: lead.id, name: next });
    }
    setEditingName(false);
  };

  const handleDragStart = (e: DragEvent) => {
    // Modo selecao com varios marcados: arrasta a selecao inteira (incluindo
    // este card se ele ainda nao estiver na selecao).
    if (selectionMode && selectedIds && selectedIds.size > 0) {
      const ids = new Set(selectedIds);
      ids.add(lead.id);
      e.dataTransfer.setData("leadIds", JSON.stringify(Array.from(ids)));
    } else {
      e.dataTransfer.setData("leadId", lead.id);
    }
    e.dataTransfer.setData("fromStage", lead.stage || "");
    e.dataTransfer.effectAllowed = "move";
  };

  const handleCardClick = () => {
    if (selectionMode) {
      onToggleSelect?.(lead.id);
      return;
    }
    onLeadClick(lead.id);
  };

  const dragCount =
    selectionMode && selectedIds && selectedIds.size > 0
      ? (selectedIds.has(lead.id) ? selectedIds.size : selectedIds.size + 1)
      : 1;

  const timeSince = formatDistanceToNow(new Date(lead.last_interaction_at), {
    addSuffix: true,
    locale: ptBR,
  });

  const initials = lead.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const tier = getScoreTier(lead.lead_score);

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={handleCardClick}
      role={selectionMode ? "checkbox" : undefined}
      aria-checked={selectionMode ? isSelected : undefined}
      className={cn(
        "group relative cursor-pointer card-premium border-l-4 p-3",
        getTimeBorderColor(lead.last_interaction_at),
        getScoreRingClass(tier),
        isActive && !selectionMode && "ring-2 ring-primary bg-primary/5",
        selectionMode && isSelected && "ring-2 ring-primary bg-primary/10",
        selectionMode && !isSelected && "hover:bg-muted/30",
      )}
    >
      {/* Checkbox e badge +N (modo selecao) */}
      {selectionMode && (
        <div className="absolute right-2 top-2 z-10">
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onToggleSelect?.(lead.id)}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Selecionar ${lead.name}`}
            className="h-5 w-5 bg-card shadow-sm"
          />
        </div>
      )}
      {selectionMode && isSelected && dragCount > 1 && (
        <div className="absolute -left-2 -top-2 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold tabular-nums text-primary-foreground shadow-md ring-2 ring-background opacity-0 transition-opacity group-active:opacity-100">
          +{dragCount - 1}
        </div>
      )}

      {/* Header */}
      <div className="flex items-start gap-2.5">
        <div className="relative flex-shrink-0">
          <Avatar className="h-9 w-9">
            {lead.profile_picture_url && (
              <AvatarImage src={lead.profile_picture_url} alt={lead.name} />
            )}
            <AvatarFallback className="bg-primary/10 text-[11px] font-bold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          {tier && (
            <ScoreBadge
              score={lead.lead_score}
              className="absolute -bottom-1 -right-1 shadow-sm ring-2 ring-card"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <PriorityDot priority={lead.priority} />
            {editingName ? (
              <Input
                autoFocus
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onBlur={commitName}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  if (e.key === "Escape") setEditingName(false);
                }}
                className="h-6 text-sm font-semibold px-1.5"
                placeholder="Nome do lead"
              />
            ) : (
              <p className="truncate font-display text-[15px] font-semibold tracking-tight text-foreground">
                {lead.name}
              </p>
            )}
          </div>
          {lead.phone && (
            <p className="truncate text-xs font-medium tabular-nums text-muted-foreground">
              {formatPhoneDisplay(lead.phone)}
            </p>
          )}
          {snippet ? (
            <p className="truncate text-xs italic text-muted-foreground/80 mt-0.5">
              "...{highlightTerm(snippet, search || "")}..."
            </p>
          ) : lastMessage && (
            <p className="truncate text-xs text-muted-foreground/90 mt-0.5">
              {lastMessage.direction === "outbound" && (
                <span className="font-medium text-muted-foreground">Você: </span>
              )}
              {lastMessage.content}
            </p>
          )}
        </div>
      </div>

      {/* Badges */}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {lead.source && (
          <Badge
            variant="secondary"
            className={cn(
              "border-0 px-1.5 py-0 text-[10px] font-medium",
              sourceColors[lead.source] || "",
            )}
          >
            {lead.source}
          </Badge>
        )}
        {lead.estimated_value > 0 && !editingValue && (
          <Badge
            variant="secondary"
            className="cursor-pointer gap-0.5 border-0 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-semibold tabular-nums text-emerald-700 ring-1 ring-emerald-500/20 hover:bg-emerald-500/15 dark:text-emerald-400"
            onClick={(e) => { e.stopPropagation(); setValueInput(String(lead.estimated_value || "")); setEditingValue(true); }}
          >
            <DollarSign className="h-2.5 w-2.5" />
            R$ {Number(lead.estimated_value).toLocaleString("pt-BR")}
          </Badge>
        )}
      </div>

      {/* Inline value editor */}
      {editingValue && (
        <div className="mt-1.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <span className="text-[10px] text-muted-foreground">R$</span>
          <Input
            autoFocus
            value={valueInput}
            onChange={(e) => setValueInput(e.target.value.replace(/[^\d.,]/g, ""))}
            className="h-6 text-xs px-1.5 flex-1"
            placeholder="0"
            inputMode="decimal"
            onBlur={() => {
              const val = parseFloat(valueInput.replace(",", ".")) || 0;
              updateLead.mutate({ id: lead.id, estimated_value: val });
              setEditingValue(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setEditingValue(false);
            }}
          />
        </div>
      )}

      {/* Footer */}
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Clock className="h-3 w-3" />
          {timeSince}
        </span>
        {lead.unread_messages > 0 && (
          <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px] font-semibold tabular-nums animate-pulse">
            {lead.unread_messages}
          </Badge>
        )}
      </div>

      {/* Quick actions on hover */}
      <div className="mt-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={(e) => { e.stopPropagation(); setNameInput(lead.name); setEditingName(true); }}
          className="rounded p-1 text-muted-foreground hover:bg-primary/10 hover:text-primary"
          title="Editar nome"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); setValueInput(String(lead.estimated_value || "")); setEditingValue(true); }}
          className="rounded p-1 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
          title="Definir valor"
        >
          <DollarSign className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onConvert(lead.id); }}
          className="rounded p-1 text-muted-foreground hover:bg-emerald-100 hover:text-emerald-700"
          title="Converter"
        >
          <CheckCircle className="h-3.5 w-3.5" />
        </button>
        {onMove && (
          <button
            onClick={(e) => { e.stopPropagation(); onMove(lead.id); }}
            className="rounded p-1 text-muted-foreground hover:bg-blue-100 hover:text-blue-700"
            title="Mover para outro pipeline/stage"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

export default memo(LeadKanbanCard);
