import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Baby, User } from "lucide-react";
import { TOOTH_CONDITIONS } from "@/types/dental";

interface OdontogramToolbarProps {
  type: "adult" | "deciduous";
  onToggleType: () => void;
  version: number;
  showLegend: boolean;
  onToggleLegend: () => void;
}

const OdontogramToolbar = ({ type, onToggleType, version, showLegend, onToggleLegend }: OdontogramToolbarProps) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-display font-semibold">Odontograma</h3>
          <Badge variant="secondary" className="text-xs">v{version}</Badge>
          <Badge variant="outline" className="text-xs">{type === "adult" ? "Adulto (32)" : "Decíduo (20)"}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onToggleType} className="gap-1.5">
            {type === "adult" ? <Baby className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
            {type === "adult" ? "Decíduo" : "Adulto"}
          </Button>
          <Button variant="outline" size="sm" onClick={onToggleLegend}>Legenda</Button>
        </div>
      </div>
      {showLegend && (
        <div className="rounded-lg border bg-muted/30 p-3">
          <h4 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Legenda</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
            {Object.entries(TOOTH_CONDITIONS).map(([key, { label, color, symbol }]) => (
              <div key={key} className="flex items-center gap-1.5 text-xs">
                <span className="h-3 w-3 rounded-sm border border-border shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate">{label}</span>
                {symbol && <span className="text-[10px] font-mono text-muted-foreground">({symbol})</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default OdontogramToolbar;
