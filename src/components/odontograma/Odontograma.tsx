import { useState, useCallback } from "react";
import OdontogramGrid from "./OdontogramGrid";
import OdontogramToolbar from "./OdontogramToolbar";
import ConditionPalette from "./ConditionPalette";
import ToothDetailPanel from "./ToothDetailPanel";
import { FULL_TOOTH_CONDITIONS } from "./constants";
import { useOdontogram, useCreateOdontogram, useUpsertToothCondition, useRemoveToothCondition } from "@/hooks/useOdontogram";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import type { ToothCondition } from "@/types/dental";

interface OdontogramaProps {
  patientId: string;
}

const Odontograma = ({ patientId }: OdontogramaProps) => {
  const [type, setType] = useState<"adult" | "deciduous">("adult");
  const [selectedTooth, setSelectedTooth] = useState<string | null>(null);
  const [activeCondition, setActiveCondition] = useState<string>("carie");
  const [showLegend, setShowLegend] = useState(false);

  const { data: odontogram, isLoading } = useOdontogram(patientId, type);
  const createOdontogram = useCreateOdontogram();
  const upsertCondition = useUpsertToothCondition();
  const removeCondition = useRemoveToothCondition();

  const conditions = odontogram?.tooth_conditions || [];

  const handleToothClick = useCallback((toothNumber: string) => {
    setSelectedTooth((prev) => (prev === toothNumber ? null : toothNumber));
  }, []);

  const handleFaceClick = useCallback((toothNumber: string, face: string) => {
    if (!odontogram) return;
    const isFullTooth = FULL_TOOTH_CONDITIONS.includes(activeCondition);
    upsertCondition.mutate({ odontogramId: odontogram.id, toothNumber, face: isFullTooth ? "full" : face, condition: activeCondition });
    setSelectedTooth(toothNumber);
  }, [odontogram, activeCondition, upsertCondition]);

  const handleRemoveCondition = useCallback((cond: ToothCondition) => {
    if (!odontogram) return;
    removeCondition.mutate({ conditionId: cond.id, odontogramId: odontogram.id, toothNumber: cond.tooth_number, face: cond.face, oldCondition: cond.condition });
  }, [odontogram, removeCondition]);

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  if (!odontogram) {
    return (
      <div className="text-center py-12 space-y-3">
        <p className="text-sm text-muted-foreground">Nenhum odontograma encontrado para este paciente.</p>
        <Button onClick={() => createOdontogram.mutate({ patientId, type })} disabled={createOdontogram.isPending}>
          {createOdontogram.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Criar Odontograma
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <OdontogramToolbar type={type} onToggleType={() => { setType((p) => p === "adult" ? "deciduous" : "adult"); setSelectedTooth(null); }}
        version={odontogram.version} showLegend={showLegend} onToggleLegend={() => setShowLegend((p) => !p)} />
      <div className="grid gap-4 lg:grid-cols-[1fr_200px]">
        <div className="space-y-4">
          <div className="rounded-lg border bg-card p-4 overflow-x-auto">
            <OdontogramGrid type={type} conditions={conditions} selectedTooth={selectedTooth} onToothClick={handleToothClick} onFaceClick={handleFaceClick} />
          </div>
          <ToothDetailPanel toothNumber={selectedTooth} conditions={conditions} onRemoveCondition={handleRemoveCondition} />
        </div>
        <div className="rounded-lg border bg-card p-3 h-fit max-h-[70vh] overflow-y-auto hidden lg:block">
          <ConditionPalette activeCondition={activeCondition} onConditionChange={setActiveCondition} />
        </div>
      </div>
      <div className="lg:hidden rounded-lg border bg-card p-3">
        <ConditionPalette activeCondition={activeCondition} onConditionChange={setActiveCondition} />
      </div>
    </div>
  );
};

export default Odontograma;
