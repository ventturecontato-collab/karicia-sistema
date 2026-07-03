import { useState, useMemo, useCallback, useRef, useEffect, type DragEvent } from "react";
import type { PipelineStage, LeadRow } from "@/hooks/useLeads";
import { useStageLeads } from "@/hooks/useStageLeads";
import type { LeadFilters } from "@/hooks/useLeads";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import LeadKanbanCard from "./LeadKanbanCard";

interface Props {
  stage: PipelineStage;
  totalCount: number;
  filters: LeadFilters;
  searchLeads?: LeadRow[];
  isSearchMode: boolean;
  selectedLeadId?: string;
  snippets?: Map<string, string>;
  search?: string;
  pipelineId?: string | null;
  onDrop: (leadIds: string[], fromStage: string, toStage: string) => void;
  onLeadClick: (id: string) => void;
  onConvert: (id: string) => void;
  onMove: (id: string) => void;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

const KanbanColumn = ({
  stage,
  totalCount,
  filters,
  searchLeads,
  isSearchMode,
  selectedLeadId,
  snippets,
  search,
  pipelineId,
  onDrop,
  onLeadClick,
  onConvert,
  onMove,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
}: Props) => {
  const [dragOver, setDragOver] = useState(false);

  // Modo normal: busca própria com paginação por cursor
  const stageQuery = useStageLeads(stage.name, filters, 40, !isSearchMode, pipelineId);

  // Scroll restoration: salva/restaura posicao por pipeline+stage via
  // sessionStorage. Permite o usuario voltar do LeadChat e continuar de onde
  // estava na fila, em vez de perder o scroll.
  const scrollRef = useRef<HTMLDivElement>(null);
  const storageKey = `kanban-scroll:${pipelineId ?? "default"}:${stage.name}`;
  const restoredRef = useRef(false);

  // Restaura quando os leads aparecem pela primeira vez (precisa ter altura
  // renderizada para conseguir scrollar). Usa flag pra rodar so uma vez por
  // mount — evita interferir com scrolls manuais subsequentes.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const hasLeads = stageQuery.data?.pages[0]?.data.length ?? 0;
  useEffect(() => {
    if (restoredRef.current) return;
    if (!scrollRef.current) return;
    if (hasLeads === 0 && !isSearchMode) return;
    const saved = sessionStorage.getItem(storageKey);
    if (saved) {
      scrollRef.current.scrollTop = Number(saved) || 0;
    }
    restoredRef.current = true;
  }, [hasLeads, isSearchMode, storageKey]);

  // Salva com debounce para nao bater no sessionStorage em todo evento de scroll
  const saveScroll = useMemo(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    return () => {
      if (!scrollRef.current) return;
      const top = scrollRef.current.scrollTop;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        sessionStorage.setItem(storageKey, String(top));
      }, 150);
    };
  }, [storageKey]);

  // Reset deliberado em mudanca de filtro/busca — a lista muda e o user
  // espera ver do topo
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = 0;
    sessionStorage.removeItem(storageKey);
    restoredRef.current = true; // ja "restaurou" (para 0)
  }, [filters.search, filters.source, filters.priority, storageKey]);

  // Leads: search mode usa prop, normal mode usa dados paginados
  const leads = useMemo(() => {
    if (isSearchMode) return searchLeads ?? [];
    return stageQuery.data?.pages.flatMap((p) => p.data) ?? [];
  }, [isSearchMode, searchLeads, stageQuery.data?.pages]);

  const hasMore = !isSearchMode && !!stageQuery.hasNextPage;
  const remaining = totalCount - leads.length;

  // Count real: no modo busca usa length, no modo normal usa totalCount da RPC
  const displayCount = isSearchMode ? leads.length : totalCount;

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => setDragOver(false), []);

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const fromStage = e.dataTransfer.getData("fromStage");
      const leadIdsJson = e.dataTransfer.getData("leadIds");
      if (leadIdsJson) {
        try {
          const ids = JSON.parse(leadIdsJson) as string[];
          if (Array.isArray(ids) && ids.length > 0 && fromStage) {
            onDrop(ids, fromStage, stage.name);
            return;
          }
        } catch {
          // Fallback para singular abaixo
        }
      }
      const leadId = e.dataTransfer.getData("leadId");
      if (leadId && fromStage) onDrop([leadId], fromStage, stage.name);
    },
    [onDrop, stage.name]
  );

  return (
    <div
      className={`flex w-[85vw] sm:w-[280px] flex-shrink-0 flex-col rounded-xl border transition-colors snap-center ${
        dragOver ? "border-primary bg-primary/5" : "border-border bg-muted/30"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: stage.color }} />
        <span className="text-sm font-semibold">{stage.name}</span>
        <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {displayCount}
        </span>
      </div>

      {/* Cards */}
      <div
        ref={scrollRef}
        onScroll={saveScroll}
        className="flex-1 space-y-2 overflow-y-auto p-2"
        style={{ maxHeight: "60vh" }}
      >
        {leads.map((lead) => (
          <LeadKanbanCard
            key={lead.id}
            lead={lead}
            isActive={lead.id === selectedLeadId}
            onLeadClick={onLeadClick}
            onConvert={onConvert}
            onMove={onMove}
            snippet={snippets?.get(lead.id)}
            search={search}
            lastMessage={
              lead.last_message_content
                ? { content: lead.last_message_content, direction: lead.last_message_direction ?? "" }
                : undefined
            }
            selectionMode={selectionMode}
            isSelected={selectedIds?.has(lead.id) ?? false}
            selectedIds={selectedIds}
            onToggleSelect={onToggleSelect}
          />
        ))}
        {leads.length === 0 && !stageQuery.isLoading && (
          <p className="py-8 text-center text-xs text-muted-foreground">Nenhum lead</p>
        )}
        {stageQuery.isLoading && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}

        {/* Botão Carregar mais */}
        {hasMore && remaining > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-xs text-muted-foreground"
            onClick={(e) => {
              e.stopPropagation();
              stageQuery.fetchNextPage();
            }}
            disabled={stageQuery.isFetchingNextPage}
          >
            {stageQuery.isFetchingNextPage ? (
              <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Carregando...</>
            ) : (
              `Carregar mais (${remaining} restantes)`
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

export default KanbanColumn;
