import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRightLeft, Loader2, Layers } from "lucide-react";
import { toast } from "sonner";
import {
  useLeadById,
  useMoveLead,
  useMoveLeadsBatch,
  usePipelineStages,
} from "@/hooks/useLeads";
import { usePipelines, useDefaultPipeline } from "@/hooks/usePipelines";

interface Props {
  /** Single mode: leadId presente, leadIds vazio/undefined. */
  leadId?: string | null;
  /** Batch mode: leadIds presente com 1+ ids. */
  leadIds?: string[];
  onClose: () => void;
}

const MoveLeadDialog = ({ leadId, leadIds, onClose }: Props) => {
  const isBatchMode = !!leadIds && leadIds.length > 0;
  const open = isBatchMode || !!leadId;

  // Single-mode lookup (so faz query quando nao e batch)
  const { data: lead } = useLeadById(isBatchMode ? undefined : leadId ?? undefined);

  const { data: pipelines = [] } = usePipelines();
  const defaultPipeline = useDefaultPipeline();
  const moveLead = useMoveLead();
  const moveBatch = useMoveLeadsBatch();

  const [targetPipelineId, setTargetPipelineId] = useState<string>("");
  const [targetStage, setTargetStage] = useState<string>("");

  const { data: targetStages = [] } = usePipelineStages(targetPipelineId || null);

  useEffect(() => {
    if (!open) {
      setTargetPipelineId("");
      setTargetStage("");
      return;
    }
    if (isBatchMode) {
      // Em batch, default para o pipeline padrao (sem lead unico de referencia)
      if (defaultPipeline) setTargetPipelineId(defaultPipeline.id);
      return;
    }
    if (lead?.pipeline_id) {
      setTargetPipelineId(lead.pipeline_id);
    } else if (defaultPipeline) {
      setTargetPipelineId(defaultPipeline.id);
    }
  }, [open, isBatchMode, lead?.pipeline_id, defaultPipeline?.id]);

  useEffect(() => {
    if (!targetStages.length) return;
    if (isBatchMode) {
      // Em batch, default para o primeiro stage normal/initial
      const initial = targetStages.find((s) => s.stage_type === "initial") ?? targetStages[0];
      setTargetStage(initial?.name ?? "");
      return;
    }
    // Single: preserva stage atual se existir no pipeline alvo
    const currentInTarget = targetStages.find((s) => s.name === lead?.stage);
    if (currentInTarget) {
      setTargetStage(currentInTarget.name);
    } else {
      const initial = targetStages.find((s) => s.stage_type === "initial") ?? targetStages[0];
      setTargetStage(initial?.name ?? "");
    }
  }, [targetStages, isBatchMode, lead?.stage]);

  const currentPipeline = useMemo(
    () => pipelines.find((p) => p.id === lead?.pipeline_id) ?? null,
    [pipelines, lead?.pipeline_id]
  );

  const isPending = moveLead.isPending || moveBatch.isPending;

  const canSubmit = isBatchMode
    ? !!targetPipelineId && !!targetStage && !isPending && (leadIds?.length ?? 0) > 0
    : !!lead &&
      !!targetPipelineId &&
      !!targetStage &&
      !isPending &&
      (targetPipelineId !== lead.pipeline_id || targetStage !== lead.stage);

  const handleSubmit = () => {
    if (!canSubmit) return;
    const stageInTarget = targetStages.find((s) => s.name === targetStage);
    if (!stageInTarget) {
      toast.error("Stage não pertence ao pipeline selecionado");
      return;
    }

    if (isBatchMode) {
      moveBatch.mutate(
        {
          leadIds: leadIds!,
          toStage: targetStage,
          toPipelineId: targetPipelineId,
        },
        { onSuccess: () => onClose() }
      );
      return;
    }

    if (!lead) return;
    moveLead.mutate(
      {
        leadId: lead.id,
        fromStage: lead.stage ?? "",
        toStage: targetStage,
        toPipelineId: targetPipelineId !== lead.pipeline_id ? targetPipelineId : undefined,
      },
      { onSuccess: () => onClose() }
    );
  };

  const batchCount = leadIds?.length ?? 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isBatchMode ? <Layers className="h-5 w-5" /> : <ArrowRightLeft className="h-5 w-5" />}
            {isBatchMode
              ? `Mover ${batchCount} ${batchCount === 1 ? "lead" : "leads"}`
              : "Mover Lead"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {!isBatchMode && lead && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              <p className="font-medium">{lead.name}</p>
              <p className="text-xs text-muted-foreground">
                Pipeline atual: {currentPipeline?.name ?? "-"} · Stage: {lead.stage ?? "-"}
              </p>
            </div>
          )}

          {isBatchMode && (
            <div className="rounded-md border bg-primary/5 p-3 text-sm">
              <p className="font-medium">
                {batchCount} {batchCount === 1 ? "lead selecionado" : "leads selecionados"}
              </p>
              <p className="text-xs text-muted-foreground">
                Todos serão movidos para o pipeline e stage escolhidos abaixo.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label>Pipeline de destino</Label>
            <Select value={targetPipelineId} onValueChange={setTargetPipelineId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um pipeline" />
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
          </div>

          <div className="space-y-2">
            <Label>Stage de destino</Label>
            <Select value={targetStage} onValueChange={setTargetStage} disabled={!targetStages.length}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma stage" />
              </SelectTrigger>
              <SelectContent>
                {targetStages.map((s) => (
                  <SelectItem key={s.id} value={s.name}>
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit} className="gap-1.5">
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Movendo...
              </>
            ) : (
              <>
                <ArrowRightLeft className="h-4 w-4" />
                {isBatchMode ? `Mover ${batchCount}` : "Mover"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MoveLeadDialog;
