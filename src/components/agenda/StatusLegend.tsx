import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Info } from "lucide-react";
import { STATUS_COLORS, STATUS_LABELS } from "@/hooks/useAppointments";

export function StatusLegend() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <Info className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-3" align="end">
        <p className="text-xs font-semibold mb-2">Legenda de Status</p>
        <div className="space-y-1.5">
          {Object.entries(STATUS_LABELS).map(([key, label]) => (
            <div key={key} className="flex items-center gap-2 text-xs">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: STATUS_COLORS[key] }}
              />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
