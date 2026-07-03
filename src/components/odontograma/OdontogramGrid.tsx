import { memo } from "react";
import ToothSVG from "./ToothSVG";
import { FDI_ADULT_TEETH, FDI_DECIDUOUS_TEETH } from "@/types/dental";
import type { ToothCondition } from "@/types/dental";

interface OdontogramGridProps {
  type: "adult" | "deciduous";
  conditions: ToothCondition[];
  selectedTooth: string | null;
  onToothClick: (toothNumber: string) => void;
  onFaceClick: (toothNumber: string, face: string) => void;
}

const OdontogramGrid = memo(({ type, conditions, selectedTooth, onToothClick, onFaceClick }: OdontogramGridProps) => {
  const teeth = type === "adult" ? FDI_ADULT_TEETH : FDI_DECIDUOUS_TEETH;
  const getToothConditions = (toothNumber: string): ToothCondition[] => conditions.filter((c) => c.tooth_number === toothNumber);

  const renderRow = (toothNumbers: string[], label: string) => (
    <div className="flex items-center gap-1">
      <span className="text-[10px] text-muted-foreground w-6 text-right shrink-0">{label}</span>
      <div className="flex gap-0.5 flex-wrap">
        {toothNumbers.map((num) => (
          <ToothSVG key={num} toothNumber={num} conditions={getToothConditions(num)}
            isSelected={selectedTooth === num} onToothClick={onToothClick} onFaceClick={onFaceClick} />
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-3 overflow-x-auto">
      <div className="space-y-1">
        <div className="flex items-center gap-2 mb-1">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs font-semibold text-muted-foreground uppercase">Arcada Superior</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <div className="flex gap-4 justify-center flex-wrap">
          {renderRow(teeth.upper_right, "Q1")}
          <div className="w-px bg-border self-stretch" />
          {renderRow(teeth.upper_left, "Q2")}
        </div>
      </div>
      <div className="h-px bg-border" />
      <div className="space-y-1">
        <div className="flex items-center gap-2 mb-1">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs font-semibold text-muted-foreground uppercase">Arcada Inferior</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <div className="flex gap-4 justify-center flex-wrap">
          {renderRow(teeth.lower_left, "Q3")}
          <div className="w-px bg-border self-stretch" />
          {renderRow(teeth.lower_right, "Q4")}
        </div>
      </div>
    </div>
  );
});

OdontogramGrid.displayName = "OdontogramGrid";
export default OdontogramGrid;
