import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePipelineStages, type LeadRow } from "@/hooks/useLeads";
import { exportLeadsCsv } from "@/utils/exportLeadsCsv";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId?: string | null;
}

const PAGE_SIZE = 1000;
const MAX_PAGES = 50; // safety: max 50.000 leads

const ExportLeadsDialog = ({ open, onOpenChange, pipelineId }: Props) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const { data: pipelineStages = [] } = usePipelineStages(pipelineId ?? null);

  const [stage, setStage] = useState<string>("all");
  const [source, setSource] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string>("");

  async function fetchAllLeads(): Promise<LeadRow[]> {
    if (!clinicId) throw new Error("Sem clinica");
    const all: LeadRow[] = [];
    let page = 0;

    while (page < MAX_PAGES) {
      let query = supabase
        .from("leads")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("last_interaction_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (pipelineId) query = query.eq("pipeline_id", pipelineId);
      if (stage !== "all") query = query.eq("stage", stage);
      if (source !== "all") query = query.eq("source", source);
      if (priority !== "all") query = query.eq("priority", priority);

      const { data, error } = await query;
      if (error) throw error;
      if (!data || data.length === 0) break;

      all.push(...(data as LeadRow[]));
      setProgress(`Buscando leads... ${all.length} carregados`);

      if (data.length < PAGE_SIZE) break;
      page++;
    }

    return all;
  }

  const handleExport = async () => {
    setLoading(true);
    setProgress("Iniciando...");
    try {
      const leads = await fetchAllLeads();

      if (leads.length === 0) {
        toast.warning("Nenhum lead encontrado com os filtros selecionados.");
        return;
      }

      const date = new Date().toISOString().slice(0, 10);
      const stageLabel = stage !== "all" ? `-${stage.toLowerCase().replace(/\s+/g, "_")}` : "";
      exportLeadsCsv(leads, `leads${stageLabel}-${date}.csv`);

      toast.success(`${leads.length} lead(s) exportado(s) com sucesso!`);
      onOpenChange(false);
    } catch (err) {
      console.error("[ExportLeadsDialog] error:", err);
      toast.error(`Erro ao exportar: ${(err as Error).message}`);
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  const handleClose = (v: boolean) => {
    if (loading) return;
    if (!v) {
      setStage("all");
      setSource("all");
      setPriority("all");
    }
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Exportar Leads em CSV
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Use os filtros abaixo para escolher quais leads exportar. Deixe em "Todos" para exportar tudo.
          </p>

          <div className="space-y-2">
            <Label>Stage do pipeline</Label>
            <Select value={stage} onValueChange={setStage} disabled={loading}>
              <SelectTrigger>
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os stages</SelectItem>
                {pipelineStages.map((s) => (
                  <SelectItem key={s.id} value={s.name}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Origem</Label>
              <Select value={source} onValueChange={setSource} disabled={loading}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="telefone">Telefone</SelectItem>
                  <SelectItem value="presencial">Presencial</SelectItem>
                  <SelectItem value="site">Site</SelectItem>
                  <SelectItem value="redes_sociais">Redes Sociais</SelectItem>
                  <SelectItem value="indicacao">Indicacao</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority} disabled={loading}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="media">Media</SelectItem>
                  <SelectItem value="baixa">Baixa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading && progress && (
            <div className="text-xs text-muted-foreground text-center py-2">{progress}</div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleExport} disabled={loading} className="gap-1.5">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Exportando...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Baixar CSV
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExportLeadsDialog;
