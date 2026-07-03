import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { TOOTH_NAMES, TOOTH_CONDITIONS, FACE_LABELS } from "@/types/dental";
import type { ToothCondition } from "@/types/dental";

interface ToothDetailPanelProps {
  toothNumber: string | null;
  conditions: ToothCondition[];
  onRemoveCondition: (condition: ToothCondition) => void;
}

const ToothDetailPanel = ({ toothNumber, conditions, onRemoveCondition }: ToothDetailPanelProps) => {
  if (!toothNumber) {
    return <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Selecione um dente para ver detalhes</CardContent></Card>;
  }

  const toothConditions = conditions.filter((c) => c.tooth_number === toothNumber);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <span className="font-mono text-primary">{toothNumber}</span>
          <span>{TOOTH_NAMES[toothNumber] || `Dente ${toothNumber}`}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {toothConditions.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhuma condição registrada (hígido)</p>
        ) : (
          <div className="space-y-1.5">
            {toothConditions.map((cond) => {
              const condInfo = TOOTH_CONDITIONS[cond.condition];
              return (
                <div key={cond.id} className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-3 w-3 rounded-sm border shrink-0" style={{ backgroundColor: condInfo?.color || "#ccc" }} />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{condInfo?.label || cond.condition}</p>
                      <p className="text-[10px] text-muted-foreground">{FACE_LABELS[cond.face] || cond.face}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0" onClick={() => onRemoveCondition(cond)}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ToothDetailPanel;
