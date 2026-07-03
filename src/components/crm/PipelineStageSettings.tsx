import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ArrowUp, ArrowDown, Trash2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  usePipelineStages,
  useCreatePipelineStage,
  useUpdatePipelineStage,
  useDeletePipelineStage,
  useReorderPipelineStages,
  type PipelineStage,
} from "@/hooks/useLeads";
import { useStageCounts } from "@/hooks/useStageLeads";

import { PRESET_COLORS } from "@/constants/colors";

const STAGE_TYPE_LABELS: Record<string, string> = {
  initial: "Inicial",
  converted: "Conversão",
  lost: "Perda",
  normal: "",
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId?: string | null;
}

interface StageEdit {
  id: string;
  name: string;
  color: string;
  position: number;
  stage_type: string;
  is_new?: boolean;
}

const PipelineStageSettings = ({ open, onOpenChange, pipelineId }: Props) => {
  const { data: stages = [] } = usePipelineStages(pipelineId);
  const { data: stageCounts = {} } = useStageCounts(pipelineId ?? null);
  const createStage = useCreatePipelineStage();
  const updateStage = useUpdatePipelineStage();
  const deleteStage = useDeletePipelineStage();
  const reorderStages = useReorderPipelineStages();

  const [editStages, setEditStages] = useState<StageEdit[]>([]);
  const [saving, setSaving] = useState(false);

  // Sincronizar com dados do banco quando abrir
  useEffect(() => {
    if (open && stages.length > 0) {
      setEditStages(
        stages.map((s) => ({
          id: s.id,
          name: s.name,
          color: s.color,
          position: s.position,
          stage_type: s.stage_type,
        }))
      );
    }
  }, [open, stages]);

  const getLeadCount = (stageName: string) => stageCounts[stageName] ?? 0;

  const handleNameChange = (idx: number, name: string) => {
    setEditStages((prev) => prev.map((s, i) => (i === idx ? { ...s, name } : s)));
  };

  const handleColorChange = (idx: number, color: string) => {
    setEditStages((prev) => prev.map((s, i) => (i === idx ? { ...s, color } : s)));
  };

  const handleMoveUp = (idx: number) => {
    if (idx === 0) return;
    setEditStages((prev) => {
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next.map((s, i) => ({ ...s, position: i }));
    });
  };

  const handleMoveDown = (idx: number) => {
    if (idx >= editStages.length - 1) return;
    setEditStages((prev) => {
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next.map((s, i) => ({ ...s, position: i }));
    });
  };

  const handleAddStage = () => {
    const newPosition = editStages.length;
    setEditStages((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}`,
        name: "",
        color: PRESET_COLORS[newPosition % PRESET_COLORS.length],
        position: newPosition,
        stage_type: "normal",
        is_new: true,
      },
    ]);
  };

  const handleRemoveStage = (idx: number) => {
    const stage = editStages[idx];
    if (stage.stage_type !== "normal") {
      toast.error("Etapas especiais (Inicial, Conversão, Perda) não podem ser excluídas");
      return;
    }
    // Verificar se tem leads (para stages existentes)
    if (!stage.is_new) {
      const originalStage = stages.find((s) => s.id === stage.id);
      const count = originalStage ? getLeadCount(originalStage.name) : 0;
      if (count > 0) {
        toast.error(`Não é possível excluir: ${count} lead(s) nesta etapa. Mova-os primeiro.`);
        return;
      }
    }
    setEditStages((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, position: i })));
  };

  const handleSave = async () => {
    // Validações
    const names = editStages.map((s) => s.name.trim());
    if (names.some((n) => !n)) {
      toast.error("Todas as etapas precisam ter um nome");
      return;
    }
    if (new Set(names).size !== names.length) {
      toast.error("Nomes de etapas devem ser únicos");
      return;
    }

    setSaving(true);
    try {
      // 1. Deletar stages removidas
      const currentIds = new Set(editStages.filter((s) => !s.is_new).map((s) => s.id));
      const toDelete = stages.filter((s) => !currentIds.has(s.id));
      for (const s of toDelete) {
        await deleteStage.mutateAsync(s.id);
      }

      // 2. Criar stages novas
      if (!pipelineId && editStages.some((es) => es.is_new)) {
        throw new Error("Selecione um pipeline antes de adicionar novas etapas");
      }
      for (const s of editStages.filter((es) => es.is_new)) {
        await createStage.mutateAsync({
          name: s.name.trim(),
          color: s.color,
          position: s.position,
          pipeline_id: pipelineId!,
        });
      }

      // 3. Atualizar stages existentes (nome/cor)
      for (const s of editStages.filter((es) => !es.is_new)) {
        const original = stages.find((os) => os.id === s.id);
        if (original && (original.name !== s.name.trim() || original.color !== s.color)) {
          await updateStage.mutateAsync({
            id: s.id,
            name: s.name.trim(),
            color: s.color,
          });
        }
      }

      // 4. Reordenar
      const reorderList = editStages
        .filter((s) => !s.is_new)
        .map((s) => ({ id: s.id, position: s.position }));
      if (reorderList.length > 0) {
        await reorderStages.mutateAsync(reorderList);
      }

      toast.success("Pipeline atualizado com sucesso!");
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Configurar Pipeline</DialogTitle>
        </DialogHeader>

        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
          {editStages.map((stage, idx) => {
            const originalStage = stages.find((s) => s.id === stage.id);
            const leadCount = originalStage ? getLeadCount(originalStage.name) : 0;
            const isSpecial = stage.stage_type !== "normal";

            return (
              <div
                key={stage.id}
                className="flex items-center gap-2 rounded-lg border p-2"
              >
                {/* Reorder buttons */}
                <div className="flex flex-col gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5"
                    onClick={() => handleMoveUp(idx)}
                    disabled={idx === 0}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5"
                    onClick={() => handleMoveDown(idx)}
                    disabled={idx >= editStages.length - 1}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                </div>

                {/* Color picker */}
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      className="h-7 w-7 rounded-full border-2 border-white shadow-sm flex-shrink-0 cursor-pointer hover:scale-110 transition-transform"
                      style={{ backgroundColor: stage.color }}
                    />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-3" align="start">
                    <div className="grid grid-cols-7 gap-1.5">
                      {PRESET_COLORS.map((c) => (
                        <button
                          key={c}
                          className="h-6 w-6 rounded-full border-2 hover:scale-110 transition-transform"
                          style={{
                            backgroundColor: c,
                            borderColor: stage.color === c ? "#000" : "transparent",
                          }}
                          onClick={() => handleColorChange(idx, c)}
                        />
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Name input */}
                <Input
                  value={stage.name}
                  onChange={(e) => handleNameChange(idx, e.target.value)}
                  placeholder="Nome da etapa"
                  className="flex-1 h-8 text-sm"
                />

                {/* Type badge */}
                {isSpecial && (
                  <Badge variant="outline" className="text-[10px] flex-shrink-0">
                    {STAGE_TYPE_LABELS[stage.stage_type]}
                  </Badge>
                )}

                {/* Lead count */}
                {!stage.is_new && leadCount > 0 && (
                  <span className="text-[11px] text-muted-foreground flex-shrink-0 tabular-nums">
                    {leadCount}
                  </span>
                )}

                {/* Delete button */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 flex-shrink-0"
                        onClick={() => handleRemoveStage(idx)}
                        disabled={isSpecial || (!stage.is_new && leadCount > 0)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isSpecial
                        ? "Etapas especiais não podem ser excluídas"
                        : !stage.is_new && leadCount > 0
                        ? `${leadCount} lead(s) nesta etapa`
                        : "Excluir etapa"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            );
          })}

          {/* Add stage button */}
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-1.5 mt-2"
            onClick={handleAddStage}
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar Etapa
          </Button>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PipelineStageSettings;
