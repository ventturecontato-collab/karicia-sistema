import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useCreateConvenio, useUpdateConvenio, type ConvenioCatalog } from "@/hooks/useConvenios";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  convenio: ConvenioCatalog | null;
}

const ConvenioFormDialog = ({ open, onOpenChange, convenio }: Props) => {
  const create = useCreateConvenio();
  const update = useUpdateConvenio();
  const editing = !!convenio;

  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setName(convenio?.name ?? "");
      setNotes(convenio?.notes ?? "");
    }
  }, [open, convenio]);

  const handleSave = () => {
    if (!name.trim()) return;
    const payload = { name: name.trim(), notes: notes.trim() || null };
    if (editing && convenio) {
      update.mutate({ id: convenio.id, ...payload }, { onSuccess: () => onOpenChange(false) });
    } else {
      create.mutate(payload, { onSuccess: () => onOpenChange(false) });
    }
  };

  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? "Editar convênio" : "Novo convênio"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="c-name">Nome *</Label>
            <Input
              id="c-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Unimed, Amil, Bradesco Saúde..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-notes">Observações</Label>
            <Textarea
              id="c-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Opcional"
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!name.trim() || pending} className="gap-1.5">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Salvar" : "Criar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ConvenioFormDialog;
