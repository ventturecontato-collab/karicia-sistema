import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Plus, Settings, Trash2, Workflow } from "lucide-react";
import { toast } from "sonner";
import {
  usePipelines,
  useCreatePipeline,
  useUpdatePipeline,
  useDeletePipeline,
} from "@/hooks/usePipelines";
import type { Pipeline } from "@/types/pipeline";
import PipelineStageSettings from "@/components/crm/PipelineStageSettings";
import { PIPELINE_COLORS } from "@/constants/colors";

const PipelinesTab = () => {
  const { data: pipelines = [], isLoading } = usePipelines();
  const createPipeline = useCreatePipeline();
  const updatePipeline = useUpdatePipeline();
  const deletePipeline = useDeletePipeline();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Pipeline | null>(null);
  const [stagesFor, setStagesFor] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PIPELINE_COLORS[0]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setColor(PIPELINE_COLORS[0]);
    setFormOpen(true);
  };

  const openEdit = (p: Pipeline) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? "");
    setColor(p.color);
    setFormOpen(true);
  };

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Informe um nome valido");
      return;
    }
    const payload = { name: trimmed, description: description.trim() || undefined, color };

    if (editing) {
      updatePipeline.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setFormOpen(false) }
      );
    } else {
      createPipeline.mutate(payload, { onSuccess: () => setFormOpen(false) });
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deletePipeline.mutate(deleteId, { onSuccess: () => setDeleteId(null) });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Workflow className="h-4 w-4" />
            Pipelines
          </h2>
          <p className="text-sm text-muted-foreground">
            Crie multiplos pipelines para segmentar fluxos de leads (ex: Vendas, Pos-venda, Retorno).
          </p>
        </div>
        <Button onClick={openCreate} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Novo Pipeline
        </Button>
      </div>

      {isLoading && (
        <div className="py-8 text-center text-sm text-muted-foreground">Carregando...</div>
      )}

      {!isLoading && pipelines.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum pipeline criado ainda.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {pipelines.map((p) => (
          <Card key={p.id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <CardTitle className="text-base truncate">{p.name}</CardTitle>
                  {p.is_default && (
                    <Badge variant="secondary" className="text-[10px]">Padrao</Badge>
                  )}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setStagesFor(p.id)}
                    title="Configurar stages"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openEdit(p)}
                    title="Editar pipeline"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => setDeleteId(p.id)}
                    disabled={p.is_default}
                    title={p.is_default ? "Pipeline padrao nao pode ser excluido" : "Excluir pipeline"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {p.description && (
                <p className="text-sm text-muted-foreground">{p.description}</p>
              )}
              <Button
                variant="outline"
                size="sm"
                className="mt-3 gap-1.5"
                onClick={() => setStagesFor(p.id)}
              >
                <Settings className="h-3.5 w-3.5" />
                Gerenciar stages
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Pipeline" : "Novo Pipeline"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Vendas, Pos-venda, Retorno"
              />
            </div>
            <div className="space-y-2">
              <Label>Descricao</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descricao opcional do pipeline"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Cor</Label>
              <div className="flex flex-wrap gap-2">
                {PIPELINE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c,
                      borderColor: color === c ? "#000" : "transparent",
                    }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleSubmit}
              disabled={createPipeline.isPending || updatePipeline.isPending}
            >
              {editing ? "Salvar" : "Criar Pipeline"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stages editor */}
      <PipelineStageSettings
        open={!!stagesFor}
        onOpenChange={(v) => !v && setStagesFor(null)}
        pipelineId={stagesFor}
      />

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Pipeline</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acao nao pode ser desfeita. O pipeline so pode ser excluido se nao tiver leads associados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PipelinesTab;
