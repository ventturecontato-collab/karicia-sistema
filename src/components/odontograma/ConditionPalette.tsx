import { TOOTH_CONDITIONS } from "@/types/dental";
import { cn } from "@/lib/utils";

interface ConditionPaletteProps {
  activeCondition: string;
  onConditionChange: (condition: string) => void;
}

const ConditionPalette = ({ activeCondition, onConditionChange }: ConditionPaletteProps) => {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Condição</h4>
      <div className="grid grid-cols-1 gap-1">
        {Object.entries(TOOTH_CONDITIONS).map(([key, { label, color, symbol }]) => (
          <button key={key} onClick={() => onConditionChange(key)}
            className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
              activeCondition === key ? "bg-primary/10 text-primary ring-1 ring-primary/30" : "hover:bg-muted/50")}>
            <span className="h-4 w-4 rounded-sm border border-border shrink-0" style={{ backgroundColor: color }} />
            <span className="truncate">{label}</span>
            {symbol && <span className="ml-auto text-[10px] font-mono text-muted-foreground">{symbol}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ConditionPalette;
