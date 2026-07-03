import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle } from "lucide-react";
import { useToggleProfessionalStatus } from "@/hooks/useProfessionals";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  professionalId: string;
  professionalName: string;
  isActive: boolean;
}

const REASONS = [
  { value: "demissao", label: "Demissão" },
  { value: "aposentadoria", label: "Aposentadoria" },
  { value: "transferencia", label: "Transferência" },
  { value: "temporario", label: "Temporário" },
  { value: "outro", label: "Outro" },
];

const DeactivateDialog = ({ open, onOpenChange, professionalId, professionalName, isActive }: Props) => {
  const toggle = useToggleProfessionalStatus();
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const handleConfirm = async () => {
    await toggle.mutateAsync({
      id: professionalId,
      is_active: !isActive,
      reason: isActive ? reason : undefined,
      notes: isActive ? notes : undefined,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            {isActive ? "Desativar Profissional" : "Reativar Profissional"}
          </DialogTitle>
          <DialogDescription>
            {isActive
              ? `Tem certeza que deseja desativar ${professionalName}?`
              : `Deseja reativar ${professionalName}?`}
          </DialogDescription>
        </DialogHeader>

        {isActive && (
          <div className="space-y-4">
            <div className="rounded-lg bg-destructive/10 p-3 text-sm space-y-1">
              <p>O que acontecerá:</p>
              <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                <li>Não aparecerá na lista de profissionais ativos</li>
                <li>Histórico será mantido</li>
              </ul>
            </div>
            <div>
              <Label>Motivo</Label>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{REASONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Observações</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant={isActive ? "destructive" : "default"} onClick={handleConfirm} disabled={toggle.isPending}>
            {toggle.isPending ? "Processando..." : isActive ? "Confirmar Desativação" : "Reativar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DeactivateDialog;
