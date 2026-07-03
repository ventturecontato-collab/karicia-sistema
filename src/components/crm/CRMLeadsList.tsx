import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, Eye, CheckCircle, XCircle, Trash2, Download } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useLeads, useDeleteLead, usePipelineStages, type LeadFilters } from "@/hooks/useLeads";
import { usePipelines, useDefaultPipeline } from "@/hooks/usePipelines";
import { formatPhoneDisplay } from "@/utils/formatters";
import LeadFormDialog from "./LeadFormDialog";
import ConvertLeadDialog from "./ConvertLeadDialog";
import LossReasonDialog from "./LossReasonDialog";
import ExportLeadsDialog from "./ExportLeadsDialog";
import PaginationControls from "@/components/shared/PaginationControls";

interface CRMLeadsListProps {
  onOpenChat: (leadId: string) => void;
}

const CRMLeadsList = ({ onOpenChat }: CRMLeadsListProps) => {
  const { data: pipelines = [] } = usePipelines();
  const defaultPipeline = useDefaultPipeline();
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const selectedPipelineId = pipelineId ?? defaultPipeline?.id ?? null;

  const [filters, setFilters] = useState<LeadFilters>({});
  const [showNew, setShowNew] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [convertId, setConvertId] = useState<string | null>(null);
  const [lossId, setLossId] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const leadsFilters = useMemo(
    () => ({ ...filters, pipeline_id: selectedPipelineId ?? undefined, page, pageSize: 20 }),
    [filters, selectedPipelineId, page]
  );
  const { data: result, isLoading } = useLeads(leadsFilters);
  const leads = result?.data ?? [];
  const totalCount = result?.count ?? 0;

  useEffect(() => { setPage(0); }, [filters, selectedPipelineId]);
  const { data: pipelineStages = [] } = usePipelineStages(selectedPipelineId);
  const deleteLead = useDeleteLead();

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            className="pl-9"
            value={filters.search || ""}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
        </div>
        {pipelines.length > 1 && (
          <Select
            value={selectedPipelineId ?? undefined}
            onValueChange={(v) => setPipelineId(v)}
          >
            <SelectTrigger className="w-full sm:w-[180px]">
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
        <Select value={filters.stage || "all"} onValueChange={(v) => setFilters((f) => ({ ...f, stage: v === "all" ? undefined : v }))}>
          <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Stage" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {pipelineStages.map((s) => (
              <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.priority || "all"} onValueChange={(v) => setFilters((f) => ({ ...f, priority: v === "all" ? undefined : v }))}>
          <SelectTrigger className="w-full sm:w-[130px]"><SelectValue placeholder="Prioridade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="alta">Alta</SelectItem>
            <SelectItem value="media">Média</SelectItem>
            <SelectItem value="baixa">Baixa</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setShowExport(true)} className="gap-1.5">
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
        <Button onClick={() => setShowNew(true)} className="gap-1.5">
          <Plus className="h-4 w-4" /> Novo Lead
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border overflow-x-auto">
        <Table className="min-w-[600px]">
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="hidden md:table-cell">Origem</TableHead>
              <TableHead className="hidden sm:table-cell">Prioridade</TableHead>
              <TableHead className="hidden md:table-cell">Última Int.</TableHead>
              <TableHead className="w-[50px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Carregando...</TableCell></TableRow>
            )}
            {!isLoading && leads.length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Nenhum lead encontrado</TableCell></TableRow>
            )}
            {leads.map((lead) => {
              const hours = (Date.now() - new Date(lead.last_interaction_at).getTime()) / (1000 * 60 * 60);
              const timeColor = hours < 24 ? "text-emerald-600" : hours < 72 ? "text-amber-600" : "text-destructive";
              return (
                <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onOpenChat(lead.id)}>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell>{formatPhoneDisplay(lead.phone)}</TableCell>
                  <TableCell>
                    {(() => {
                      const stageObj = pipelineStages.find((s) => s.name === lead.stage);
                      return (
                        <Badge
                          variant="secondary"
                          style={stageObj ? { backgroundColor: `${stageObj.color}20`, color: stageObj.color } : undefined}
                        >
                          {lead.stage}
                        </Badge>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm">{lead.source || "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {lead.priority === "alta" ? "🔴" : lead.priority === "media" ? "🟡" : "⚪"} {lead.priority}
                  </TableCell>
                  <TableCell className={`hidden md:table-cell text-sm ${timeColor}`}>
                    {formatDistanceToNow(new Date(lead.last_interaction_at), { addSuffix: true, locale: ptBR })}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onOpenChat(lead.id); }}>
                          <Eye className="mr-2 h-4 w-4" /> Ver Detalhes
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setConvertId(lead.id); }}>
                          <CheckCircle className="mr-2 h-4 w-4" /> Converter
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setLossId(lead.id); }}>
                          <XCircle className="mr-2 h-4 w-4" /> Marcar Perdido
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteLead.mutate(lead.id); }}>
                          <Trash2 className="mr-2 h-4 w-4" /> Deletar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <PaginationControls page={page} pageSize={20} totalCount={totalCount} onPageChange={setPage} />

      {/* Dialogs */}
      <LeadFormDialog open={showNew} onOpenChange={setShowNew} pipelineId={selectedPipelineId} />
      <ExportLeadsDialog open={showExport} onOpenChange={setShowExport} pipelineId={selectedPipelineId} />
      <ConvertLeadDialog leadId={convertId} onClose={() => setConvertId(null)} />
      <LossReasonDialog leadId={lossId} onClose={() => setLossId(null)} />
    </div>
  );
};

export default CRMLeadsList;
