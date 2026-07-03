import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMoveLead, useUpdateLead, useLeadById, usePipelineStages } from "@/hooks/useLeads";

interface Props {
  leadId: string | null;
  onClose: () => void;
}

const reasons = [
  "Preço alto",
  "Sem interesse",
  "Outra clínica",
  "Não respondeu",
  "Outro",
];

const LossReasonDialog = ({ leadId, onClose }: Props) => {
  const [reason, setReason] = useState("Não respondeu");
  const [customReason, setCustomReason] = useState("");
  const { data: lead } = useLeadById(leadId || undefined);
  const { data: pipelineStages = [] } = usePipelineStages(lead?.pipeline_id ?? null);
  const moveLead = useMoveLead();
  const updateLead = useUpdateLead();

  const lostStage = pipelineStages.find((s) => s.stage_type === "lost");

  const handleConfirm = async () => {
    if (!leadId || !lead) return;
    const lossReason = reason === "Outro" ? customReason : reason;

    moveLead.mutate(
      { leadId, fromStage: lead.stage || "", toStage: lostStage?.name || "Perdido" },
      {
        onSuccess: () => {
          updateLead.mutate({ id: leadId, loss_reason: lossReason, status: "perdido" } as any);
          onClose();
        },
      }
    );
  };

  return (
    <Dialog open={!!leadId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Motivo da Perda</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Motivo</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {reasons.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {reason === "Outro" && (
            <div>
              <Label>Descreva</Label>
              <Textarea value={customReason} onChange={(e) => setCustomReason(e.target.value)} rows={2} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={moveLead.isPending}>
            Confirmar Perda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LossReasonDialog;
