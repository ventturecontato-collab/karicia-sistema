import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search } from "lucide-react";
import { useDentalProcedures } from "@/hooks/useDentalProcedures";
import { useAddPlanProcedure } from "@/hooks/useTreatmentPlans";
import { FDI_ADULT_TEETH, TOOTH_FACES, FACE_LABELS } from "@/types/dental";
import type { DentalProcedureCatalog } from "@/types/dental";

interface Props { open: boolean; onOpenChange: (open: boolean) => void; planId: string; }

const allTeeth = [...FDI_ADULT_TEETH.upper_right, ...FDI_ADULT_TEETH.upper_left, ...FDI_ADULT_TEETH.lower_left, ...FDI_ADULT_TEETH.lower_right];

const AddProcedureDialog = ({ open, onOpenChange, planId }: Props) => {
  const { data: procedures = [] } = useDentalProcedures();
  const addProcedure = useAddPlanProcedure();
  const [search, setSearch] = useState("");
  const [selectedProc, setSelectedProc] = useState<DentalProcedureCatalog | null>(null);
  const [toothNumber, setToothNumber] = useState("");
  const [toothFace, setToothFace] = useState("");
  const [phase, setPhase] = useState("1");
  const [priority, setPriority] = useState("normal");
  const [value, setValue] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return procedures.slice(0, 20);
    const q = search.toLowerCase();
    return procedures.filter((p) => p.name.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)).slice(0, 20);
  }, [procedures, search]);

  const handleSelect = (proc: DentalProcedureCatalog) => { setSelectedProc(proc); setValue(String(proc.default_price || 0)); setSearch(""); };

  const handleSubmit = async () => {
    const name = selectedProc?.name || search;
    if (!name.trim()) return;
    await addProcedure.mutateAsync({ planId, procedureId: selectedProc?.id, procedureName: name, toothNumber: toothNumber.trim() || undefined, toothFace: toothFace.trim() || undefined, phase: parseInt(phase) || 1, priority, value: parseFloat(value) || 0 });
    setSelectedProc(null); setSearch(""); setToothNumber(""); setToothFace(""); setPhase("1"); setPriority("normal"); setValue("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="font-display">Adicionar Procedimento</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Procedimento *</Label>
            {selectedProc ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <div><p className="text-sm font-medium">{selectedProc.name}</p><p className="text-xs text-muted-foreground">{selectedProc.category} {selectedProc.code && `| ${selectedProc.code}`}</p></div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedProc(null)}>Alterar</Button>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Buscar procedimento..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
                </div>
                {filtered.length > 0 && (
                  <div className="max-h-40 overflow-y-auto rounded-md border">
                    {filtered.map((p) => (
                      <button key={p.id} className="flex w-full items-center justify-between px-3 py-1.5 text-left text-sm hover:bg-muted/50" onClick={() => handleSelect(p)}>
                        <div><span className="font-medium">{p.name}</span><span className="text-xs text-muted-foreground ml-2">{p.category}</span></div>
                        <span className="text-xs font-medium">R$ {Number(p.default_price).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Dente</Label>
              <Select value={toothNumber} onValueChange={setToothNumber}>
                <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent className="max-h-60"><SelectItem value=" ">Nenhum</SelectItem>{allTeeth.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Face</Label>
              <Select value={toothFace} onValueChange={setToothFace}>
                <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent><SelectItem value=" ">Nenhuma</SelectItem>{TOOTH_FACES.map((f) => <SelectItem key={f} value={f}>{FACE_LABELS[f]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2"><Label>Fase</Label><Input type="number" min={1} max={10} value={phase} onChange={(e) => setPhase(e.target.value)} /></div>
            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="urgente">Urgente</SelectItem><SelectItem value="alta">Alta</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="baixa">Baixa</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Valor (R$)</Label><Input type="number" min={0} step={0.01} value={value} onChange={(e) => setValue(e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={addProcedure.isPending || (!selectedProc && !search.trim())}>
            {addProcedure.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AddProcedureDialog;
