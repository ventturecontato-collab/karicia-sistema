import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { parseCurrencyInput, formatCurrencyInput } from "@/utils/formatters";
import {
  useCreateDentalProcedure,
  useUpdateDentalProcedure,
} from "@/hooks/useDentalProcedures";
import type { DentalProcedureCatalog } from "@/types/dental";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  procedure: DentalProcedureCatalog | null;
  /** Categorias já existentes (datalist de sugestões). */
  categories: string[];
}

const ProcedureFormDialog = ({ open, onOpenChange, procedure, categories }: Props) => {
  const create = useCreateDentalProcedure();
  const update = useUpdateDentalProcedure();
  const editing = !!procedure;

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setName(procedure?.name ?? "");
      setCategory(procedure?.category ?? "");
      setDuration(procedure?.duration_minutes != null ? String(procedure.duration_minutes) : "30");
      setPrice(
        procedure?.default_price != null
          ? formatCurrencyInput(String(Math.round(procedure.default_price * 100)))
          : "",
      );
      setDescription(procedure?.description ?? "");
    }
  }, [open, procedure]);

  const handleSave = () => {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      category: category.trim() || "Geral",
      description: description.trim() || null,
      default_price: price ? parseCurrencyInput(price) : 0,
      duration_minutes: duration ? Number(duration) : 30,
    };
    if (editing && procedure) {
      update.mutate({ id: procedure.id, ...payload }, { onSuccess: () => onOpenChange(false) });
    } else {
      create.mutate(payload, { onSuccess: () => onOpenChange(false) });
    }
  };

  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? "Editar procedimento" : "Novo procedimento"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Nome *</Label>
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Toxina botulínica" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-cat">Categoria</Label>
            <Input
              id="p-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex: Facial"
              list="procedure-categories"
            />
            <datalist id="procedure-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-dur">Duração (min)</Label>
              <Input
                id="p-dur"
                type="number"
                min={5}
                step={5}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                inputMode="numeric"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-price">Preço</Label>
              <Input
                id="p-price"
                value={price}
                onChange={(e) => setPrice(formatCurrencyInput(e.target.value))}
                placeholder="0,00"
                inputMode="numeric"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-desc">Descrição</Label>
            <Textarea
              id="p-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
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

export default ProcedureFormDialog;
