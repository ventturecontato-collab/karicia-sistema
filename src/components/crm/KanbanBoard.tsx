import { useCallback, useMemo } from "react";
import { usePipelineStages, useMoveLead, useMoveLeadsBatch, type LeadRow, type LeadFilters } from "@/hooks/useLeads";
import KanbanColumn from "./KanbanColumn";
import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  filters: LeadFilters;
  stageCounts: Record<string, number>;
  isSearchMode: boolean;
  searchLeads?: LeadRow[];
  snippets?: Map<string, string>;
  selectedLeadId?: string;
  pipelineId?: string | null;
  onLeadClick: (id: string) => void;
  onConvert: (id: string) => void;
  onLoss: (id: string) => void;
  onMove: (id: string) => void;
  /** Modo seleção em massa ativo. */
  selectionMode?: boolean;
  /** Set de IDs selecionados (mantido no parent KanbanWithChat). */
  selectedIds?: Set<string>;
  /** Toggle de selecao de um lead. */
  onToggleSelect?: (id: string) => void;
}

const KanbanBoard = ({
  filters,
  stageCounts,
  isSearchMode,
  searchLeads,
  snippets,
  selectedLeadId,
  pipelineId,
  onLeadClick,
  onConvert,
  onLoss,
  onMove,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
}: Props) => {
  const { data: stages = [], isLoading: stagesLoading } = usePipelineStages(pipelineId);
  const moveLead = useMoveLead();
  const moveBatch = useMoveLeadsBatch();

  const handleDrop = useCallback(
    (leadIds: string[], fromStage: string, toStage: string) => {
      if (fromStage === toStage) return;
      if (leadIds.length === 0) return;

      const targetStage = stages.find((s) => s.name === toStage);

      // Stages 'converted' e 'lost' precisam de dialog (motivo de perda,
      // dados de conversao). Em batch, ainda nao suportamos isso —
      // bloqueamos drop em massa para esses tipos.
      if (targetStage?.stage_type === "converted" || targetStage?.stage_type === "lost") {
        if (leadIds.length === 1) {
          if (targetStage.stage_type === "converted") onConvert(leadIds[0]);
          else onLoss(leadIds[0]);
        }
        // Em batch para converted/lost, ignora (nao move) — TODO: dialog em massa
        return;
      }

      if (leadIds.length === 1) {
        moveLead.mutate({ leadId: leadIds[0], fromStage, toStage });
      } else {
        moveBatch.mutate({ leadIds, toStage });
      }
    },
    [stages, moveLead, moveBatch, onConvert, onLoss]
  );

  // No modo busca, distribui search leads por stage
  const searchLeadsByStage = useMemo(() => {
    if (!isSearchMode || !searchLeads) return {};
    const map: Record<string, LeadRow[]> = {};
    for (const lead of searchLeads) {
      const stage = lead.stage || "";
      if (!map[stage]) map[stage] = [];
      map[stage].push(lead);
    }
    return map;
  }, [isSearchMode, searchLeads]);

  if (stagesLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory sm:snap-none">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[400px] w-[85vw] sm:w-[280px] flex-shrink-0 rounded-xl snap-center" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory sm:snap-none -mx-4 px-4 sm:mx-0 sm:px-0">
      {stages.map((stage) => (
        <KanbanColumn
          key={stage.id}
          stage={stage}
          totalCount={stageCounts[stage.name] ?? 0}
          filters={filters}
          isSearchMode={isSearchMode}
          searchLeads={searchLeadsByStage[stage.name]}
          selectedLeadId={selectedLeadId}
          snippets={snippets}
          search={filters.search}
          pipelineId={pipelineId}
          onDrop={handleDrop}
          onLeadClick={onLeadClick}
          onConvert={onConvert}
          onMove={onMove}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={onToggleSelect}
        />
      ))}
    </div>
  );
};

export default KanbanBoard;
