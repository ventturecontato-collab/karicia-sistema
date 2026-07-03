import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileText, Search, BookOpen, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  usePlaybookObjections,
  type PlaybookObjection,
  type PlaybookStep,
  type PlaybookStepResponse,
} from "@/hooks/usePlaybook";

interface Props {
  /** Texto puro (response sem mídia) → injetar no input do chat */
  onInsertText: (text: string) => void;
  /** Response com mídia → LeadChat baixa e abre o MediaPreviewDialog */
  onSendMedia: (response: PlaybookStepResponse) => void;
  /** Fechar o painel (mobile e desktop) */
  onClose?: () => void;
}

const PlaybookPanel = ({ onInsertText, onSendMedia, onClose }: Props) => {
  const { data: objections = [], isLoading } = usePlaybookObjections({ onlyActive: true });
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return objections;
    return objections.filter((o) => {
      if (
        o.title.toLowerCase().includes(q) ||
        (o.category ?? "").toLowerCase().includes(q) ||
        (o.description ?? "").toLowerCase().includes(q)
      ) {
        return true;
      }
      return o.steps.some(
        (s) =>
          s.lead_messages.some((m) => m.body.toLowerCase().includes(q)) ||
          s.responses.some((r) => r.body.toLowerCase().includes(q)),
      );
    });
  }, [objections, query]);

  const handleResponseClick = (r: PlaybookStepResponse) => {
    if (r.media_path && r.media_signed_url && r.media_type) {
      onSendMedia(r);
    } else {
      onInsertText(r.body);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-medium">
          <BookOpen className="h-4 w-4 text-primary" />
          Playbook
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Busca */}
      <div className="p-3">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar objeção..."
            className="h-8 pl-7 text-xs"
          />
        </div>
      </div>

      {/* Conteúdo */}
      {isLoading ? (
        <div className="space-y-3 p-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : objections.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm font-medium">Nenhuma objeção configurada</p>
          <p className="text-xs text-muted-foreground">
            Crie fluxos de resposta na aba <span className="font-medium">CRM → Playbook</span>.
          </p>
        </div>
      ) : (
        <ScrollArea className="flex-1 px-3 pb-3">
          <ul className="space-y-2">
            {filtered.map((obj) => (
              <ObjectionCard
                key={obj.id}
                objection={obj}
                expanded={expandedId === obj.id}
                onToggle={() => setExpandedId((cur) => (cur === obj.id ? null : obj.id))}
                onResponseClick={handleResponseClick}
              />
            ))}
            {filtered.length === 0 && (
              <li className="py-6 text-center text-xs text-muted-foreground">
                Nenhuma objeção bate com "{query}".
              </li>
            )}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
};

const ObjectionCard = ({
  objection,
  expanded,
  onToggle,
  onResponseClick,
}: {
  objection: PlaybookObjection;
  expanded: boolean;
  onToggle: () => void;
  onResponseClick: (r: PlaybookStepResponse) => void;
}) => {
  const Icon = expanded ? ChevronDown : ChevronRight;
  const totalResponses = objection.steps.reduce(
    (sum, s) => sum + s.responses.length,
    0,
  );
  const color = objection.color || null;
  return (
    <li
      className="overflow-hidden rounded-lg border bg-card"
      style={color ? { borderLeftWidth: 4, borderLeftColor: color } : undefined}
    >
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/50",
          expanded && "bg-muted/30",
        )}
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium leading-tight">{objection.title}</span>
            {objection.category && (
              <Badge
                variant="outline"
                className="h-4 text-[10px] font-normal"
                style={color ? { borderColor: color, color } : undefined}
              >
                {objection.category}
              </Badge>
            )}
          </div>
          {!expanded && (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {objection.steps.length}{" "}
              {objection.steps.length === 1 ? "passo" : "passos"} ·{" "}
              {totalResponses}{" "}
              {totalResponses === 1 ? "resposta" : "respostas"}
            </p>
          )}
        </div>
      </button>

      {expanded && (
        <div className="space-y-4 border-t bg-muted/10 px-3 py-3">
          {objection.description && (
            <p className="text-[11px] italic text-muted-foreground">
              {objection.description}
            </p>
          )}
          {objection.steps.length === 0 ? (
            <p className="py-2 text-center text-[11px] text-muted-foreground">
              Sem passos configurados
            </p>
          ) : (
            objection.steps.map((step, idx) => (
              <ConversationStep
                key={step.id}
                step={step}
                stepNumber={idx + 1}
                onResponseClick={onResponseClick}
              />
            ))
          )}
        </div>
      )}
    </li>
  );
};

const ConversationStep = ({
  step,
  stepNumber,
  onResponseClick,
}: {
  step: PlaybookStep;
  stepNumber: number;
  onResponseClick: (r: PlaybookStepResponse) => void;
}) => {
  return (
    <div className="space-y-2 rounded-md border border-border/40 bg-card/60 p-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        Passo {stepNumber}
      </p>
      {step.lead_messages.length > 0 && (
        <div className="space-y-1.5">
          {step.lead_messages.map((m) => (
            <div key={m.id} className="flex justify-start">
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-muted px-3 py-1.5 shadow-sm">
                <p className="whitespace-pre-wrap text-xs leading-snug">{m.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="space-y-1.5">
        {step.responses.map((r) => (
          <ResponseBubble key={r.id} response={r} onClick={() => onResponseClick(r)} />
        ))}
      </div>
    </div>
  );
};

const ResponseBubble = ({
  response,
  onClick,
}: {
  response: PlaybookStepResponse;
  onClick: () => void;
}) => (
  <div className="flex justify-end">
    <button
      type="button"
      onClick={onClick}
      className="group max-w-[90%] rounded-2xl rounded-tr-sm border border-primary/20 bg-primary/10 px-3 py-2 text-left shadow-sm transition-all hover:border-primary/40 hover:bg-primary/15"
    >
      <MediaPreview response={response} />
      {response.body && (
        <p className="mt-1 whitespace-pre-wrap text-xs leading-snug">{response.body}</p>
      )}
      <p className="mt-1 text-[10px] font-medium text-primary opacity-60 group-hover:opacity-100">
        {response.media_path ? "📤 Toque pra revisar e enviar" : "↗️ Toque pra inserir"}
      </p>
    </button>
  </div>
);

const MediaPreview = ({ response }: { response: PlaybookStepResponse }) => {
  const url = response.media_signed_url;
  if (!url || !response.media_type) return null;
  if (response.media_type === "image") {
    return (
      <img
        src={url}
        alt={response.media_filename ?? "preview"}
        className="max-h-40 w-full rounded-md object-cover"
        loading="lazy"
      />
    );
  }
  if (response.media_type === "video") {
    return (
      <video
        src={url}
        className="max-h-40 w-full rounded-md"
        controls={false}
        muted
        playsInline
      />
    );
  }
  return (
    <div className="inline-flex items-center gap-1.5 rounded bg-card px-2 py-1 text-[10px]">
      <FileText className="h-3 w-3" />
      {response.media_filename ?? "Documento"}
    </div>
  );
};

export default PlaybookPanel;
