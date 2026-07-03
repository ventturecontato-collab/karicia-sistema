import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Users, Target, DollarSign, Clock, Settings, CheckSquare } from "lucide-react";
import { useLeads, useLeadMetrics, type LeadFilters } from "@/hooks/useLeads";
import { useStageCounts, useDebouncedValue } from "@/hooks/useStageLeads";
import { usePipelines, useDefaultPipeline } from "@/hooks/usePipelines";
import KanbanBoard from "./KanbanBoard";
import LeadFormDialog from "./LeadFormDialog";
import ConvertLeadDialog from "./ConvertLeadDialog";
import LossReasonDialog from "./LossReasonDialog";
import PipelineStageSettings from "./PipelineStageSettings";
import MoveLeadDialog from "./MoveLeadDialog";
import EnableNotificationsBanner from "./EnableNotificationsBanner";
import BulkActionBar from "./BulkActionBar";
import { cn } from "@/lib/utils";

const KanbanWithChat = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<LeadFilters>({});
  const [showNewLead, setShowNewLead] = useState(false);
  const [convertLeadId, setConvertLeadId] = useState<string | null>(null);
  const [lossLeadId, setLossLeadId] = useState<string | null>(null);
  const [moveLeadId, setMoveLeadId] = useState<string | null>(null);
  const [showPipelineSettings, setShowPipelineSettings] = useState(false);

  // Selection mode (bulk operations)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);

  const { data: pipelines = [] } = usePipelines();
  const defaultPipeline = useDefaultPipeline();
  const urlPipeline = searchParams.get("pipeline");
  const selectedPipelineId = useMemo(() => {
    if (urlPipeline && pipelines.some((p) => p.id === urlPipeline)) return urlPipeline;
    return defaultPipeline?.id ?? null;
  }, [urlPipeline, pipelines, defaultPipeline?.id]);

  const handlePipelineChange = (id: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("pipeline", id);
    setSearchParams(next, { replace: true });
  };

  // Reset selection ao trocar de pipeline ou desligar selection mode
  useEffect(() => {
    setSelectedIds(new Set());
  }, [selectedPipelineId]);

  const toggleSelected = useCallback((leadId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) next.delete(leadId);
      else next.add(leadId);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, []);

  const handleToggleSelectionMode = () => {
    setSelectionMode((prev) => {
      const next = !prev;
      if (!next) setSelectedIds(new Set());
      return next;
    });
  };

  const selectedIdsArray = useMemo(() => Array.from(selectedIds), [selectedIds]);

  // Debounce search para evitar queries a cada tecla.
  // Trim antes do debounce evita disparo de busca só com espaços e padroniza
  // o termo (a normalização real de telefone/acento é feita server-side no RPC).
  const debouncedSearch = useDebouncedValue((filters.search || "").trim(), 300);
  const isSearchMode = !!debouncedSearch;

  // Contagens por stage (headers das colunas). Nao busca enquanto pipeline nao resolveu
  // (useStageCounts com pipelineId=null retornaria agregado cross-pipeline — indesejado aqui)
  const { data: stageCounts = {} } = useStageCounts(selectedPipelineId || null);

  // Modo busca: query global cross-stage (só ativa quando search tem valor)
  const { data: searchResult } = useLeads(
    isSearchMode ? { ...filters, search: debouncedSearch, pageSize: 200 } : undefined,
    { enabled: isSearchMode }
  );
  const searchLeads = isSearchMode ? searchResult?.data ?? [] : undefined;
  const snippets = isSearchMode ? searchResult?.snippets : undefined;

  // Métricas (agora via RPC server-side)
  const { data: metrics } = useLeadMetrics();

  const handleLeadClick = (id: string) => {
    const qs = selectedPipelineId ? `?pipeline=${selectedPipelineId}` : "";
    navigate(`/crm/chat/${id}${qs}`);
  };

  const metricCards = [
    { icon: Users, label: "Total Leads", value: metrics?.total || 0, color: "text-primary" },
    { icon: Target, label: "Conversão", value: `${metrics?.conversionRate || 0}%`, color: "text-emerald-500" },
    { icon: DollarSign, label: "Valor Potencial", value: `R$ ${(metrics?.potentialValue || 0).toLocaleString("pt-BR")}`, color: "text-amber-500" },
    { icon: Clock, label: "Tempo Médio", value: `${metrics?.avgDays || 0}d`, color: "text-blue-500" },
  ];

  return (
    <div className="space-y-4">
      <EnableNotificationsBanner />
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, telefone ou mensagem..."
            className="pl-9"
            value={filters.search || ""}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
        </div>
        {pipelines.length > 1 && (
          <Select
            value={selectedPipelineId ?? undefined}
            onValueChange={handlePipelineChange}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Pipeline" />
            </SelectTrigger>
            <SelectContent>
              {pipelines.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select
          value={filters.source || "all"}
          onValueChange={(v) => setFilters((f) => ({ ...f, source: v === "all" ? undefined : v }))}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Origem" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="whatsapp">WhatsApp</SelectItem>
            <SelectItem value="telefone">Telefone</SelectItem>
            <SelectItem value="site">Site</SelectItem>
            <SelectItem value="indicacao">Indicação</SelectItem>
            <SelectItem value="presencial">Presencial</SelectItem>
            <SelectItem value="redes_sociais">Redes Sociais</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={filters.priority || "all"}
          onValueChange={(v) => setFilters((f) => ({ ...f, priority: v === "all" ? undefined : v }))}
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="alta">Alta</SelectItem>
            <SelectItem value="media">Média</SelectItem>
            <SelectItem value="baixa">Baixa</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={selectionMode ? "default" : "outline"}
          size="sm"
          onClick={handleToggleSelectionMode}
          className={cn("gap-1.5", selectionMode && "shadow-sm")}
          title={selectionMode ? "Sair do modo de seleção" : "Selecionar múltiplos leads"}
        >
          <CheckSquare className="h-4 w-4" />
          {selectionMode ? "Selecionando" : "Selecionar"}
        </Button>
        <Button variant="outline" size="icon" onClick={() => setShowPipelineSettings(true)} title="Configurar Pipeline">
          <Settings className="h-4 w-4" />
        </Button>
        <Button onClick={() => setShowNewLead(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Novo Lead
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {metricCards.map((m) => (
          <Card key={m.label}>
            <CardContent className="flex items-center gap-3 p-4">
              <m.icon className={`h-5 w-5 ${m.color}`} />
              <div>
                <p className="text-xs text-muted-foreground">{m.label}</p>
                <p className="text-lg font-bold">{m.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Kanban */}
      {selectedPipelineId ? (
        <KanbanBoard
          filters={filters}
          stageCounts={stageCounts}
          isSearchMode={isSearchMode}
          searchLeads={searchLeads}
          snippets={snippets}
          pipelineId={selectedPipelineId}
          onLeadClick={handleLeadClick}
          onConvert={setConvertLeadId}
          onLoss={setLossLeadId}
          onMove={setMoveLeadId}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelected}
        />
      ) : (
        <div className="flex min-h-[300px] items-center justify-center text-sm text-muted-foreground">
          Carregando pipelines...
        </div>
      )}

      {/* Bulk action bar - sticky no bottom quando ha selecao */}
      <BulkActionBar
        count={selectedIds.size}
        onMove={() => setBulkMoveOpen(true)}
        onClear={clearSelection}
      />

      {/* Dialogs */}
      <LeadFormDialog open={showNewLead} onOpenChange={setShowNewLead} pipelineId={selectedPipelineId} />
      <ConvertLeadDialog leadId={convertLeadId} onClose={() => setConvertLeadId(null)} />
      <LossReasonDialog leadId={lossLeadId} onClose={() => setLossLeadId(null)} />
      <MoveLeadDialog leadId={moveLeadId} onClose={() => setMoveLeadId(null)} />
      <MoveLeadDialog
        leadIds={bulkMoveOpen ? selectedIdsArray : undefined}
        onClose={() => {
          setBulkMoveOpen(false);
          // Limpa seleção apenas se a mutation realmente completou (toast verde),
          // mas como o dialog fecha em onSuccess do mutation, é seguro limpar aqui.
          clearSelection();
        }}
      />
      <PipelineStageSettings open={showPipelineSettings} onOpenChange={setShowPipelineSettings} pipelineId={selectedPipelineId} />
    </div>
  );
};

export default KanbanWithChat;
