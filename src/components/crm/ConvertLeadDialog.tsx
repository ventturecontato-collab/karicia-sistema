import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLeadById, useConvertLead } from "@/hooks/useLeads";
import ScoreSlider from "@/components/crm/cards/ScoreSlider";

interface Props {
  leadId: string | null;
  onClose: () => void;
}

const ConvertLeadDialog = ({ leadId, onClose }: Props) => {
  const { data: lead } = useLeadById(leadId || undefined);
  const convertLead = useConvertLead();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [leadScore, setLeadScore] = useState<number | null>(null);

  useEffect(() => {
    if (lead) {
      setName(lead.name);
      setPhone(lead.phone || "");
      setEmail(lead.email || "");
      setCpf("");
      setLeadScore(lead.lead_score ?? null);
    }
  }, [lead]);

  const handleConvert = () => {
    if (!leadId || !name || leadScore == null) return;
    convertLead.mutate(
      { leadId, patientData: { full_name: name, phone, email, cpf }, leadScore },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <Dialog open={!!leadId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Converter Lead em Paciente</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-md border bg-muted/30 p-3">
            <ScoreSlider
              value={leadScore}
              onChange={setLeadScore}
              label="Lead Score (qualificação final)"
              required
            />
            <p className="mt-2 text-[11px] text-muted-foreground">
              Avalie o quão qualificado estava esse lead antes da conversão — ajuda a medir qualidade dos canais e do atendimento.
            </p>
          </div>
          <div>
            <Label>Nome *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Telefone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label>CPF (opcional)</Label>
            <Input value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={handleConvert}
            disabled={!name || leadScore == null || convertLead.isPending}
          >
            {convertLead.isPending ? "Convertendo..." : "Converter em Paciente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConvertLeadDialog;
