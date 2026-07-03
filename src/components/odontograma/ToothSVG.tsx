import { memo } from "react";
import { TOOTH_WIDTH, TOOTH_HEIGHT, FACE_PATHS, FACE_STROKE, SELECTED_STROKE, SELECTED_STROKE_WIDTH, DEFAULT_FACE_FILL, CONDITION_COLORS, CONDITION_SYMBOLS, FULL_TOOTH_CONDITIONS } from "./constants";
import { TOOTH_NAMES } from "@/types/dental";
import type { ToothCondition } from "@/types/dental";

interface ToothSVGProps {
  toothNumber: string;
  conditions: ToothCondition[];
  isSelected: boolean;
  onToothClick: (toothNumber: string) => void;
  onFaceClick: (toothNumber: string, face: string) => void;
}

const FACES = ["vestibular", "lingual", "mesial", "distal", "oclusal"] as const;

const ToothSVG = memo(({ toothNumber, conditions, isSelected, onToothClick, onFaceClick }: ToothSVGProps) => {
  const conditionMap = new Map<string, ToothCondition>();
  conditions.forEach((c) => conditionMap.set(c.face, c));

  const fullCondition = conditionMap.get("full");
  const hasFullCondition = fullCondition && FULL_TOOTH_CONDITIONS.includes(fullCondition.condition);
  const symbol = fullCondition ? CONDITION_SYMBOLS[fullCondition.condition] : null;

  const getFaceFill = (face: string): string => {
    if (hasFullCondition && fullCondition) return CONDITION_COLORS[fullCondition.condition] || DEFAULT_FACE_FILL;
    const cond = conditionMap.get(face);
    return cond ? (CONDITION_COLORS[cond.condition] || DEFAULT_FACE_FILL) : DEFAULT_FACE_FILL;
  };

  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] font-medium text-muted-foreground">{toothNumber}</span>
      <svg width={TOOTH_WIDTH} height={TOOTH_HEIGHT} viewBox={`0 0 ${TOOTH_WIDTH} ${TOOTH_HEIGHT}`} className="cursor-pointer" onClick={() => onToothClick(toothNumber)}>
        <title>{TOOTH_NAMES[toothNumber] || toothNumber}</title>
        <rect x={0.5} y={0.5} width={TOOTH_WIDTH - 1} height={TOOTH_HEIGHT - 1} rx={4} ry={4} fill="none"
          stroke={isSelected ? SELECTED_STROKE : FACE_STROKE} strokeWidth={isSelected ? SELECTED_STROKE_WIDTH : 1} />
        {FACES.map((face) => (
          <path key={face} d={FACE_PATHS[face]} fill={getFaceFill(face)} stroke={FACE_STROKE} strokeWidth={0.5}
            className="hover:opacity-80 transition-opacity" onClick={(e) => { e.stopPropagation(); onFaceClick(toothNumber, face); }}>
            <title>{face}</title>
          </path>
        ))}
        {symbol && (
          <text x={TOOTH_WIDTH / 2} y={TOOTH_HEIGHT / 2} textAnchor="middle" dominantBaseline="central"
            className="pointer-events-none select-none" fontSize={symbol.length > 1 ? 10 : 14} fontWeight="bold"
            fill={fullCondition?.condition === "ausente" ? "#6B7280" : "#FFFFFF"}>{symbol}</text>
        )}
      </svg>
    </div>
  );
});

ToothSVG.displayName = "ToothSVG";
export default ToothSVG;
