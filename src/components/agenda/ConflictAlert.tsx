import { AlertTriangle, Clock, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { AppointmentConflict, TimeSlot } from "@/hooks/useAppointments";


interface ConflictAlertProps {
  hasConflict: boolean;
  conflicts: AppointmentConflict[];
  suggestions: TimeSlot[];
  isOutsideWorkingHours: boolean;
  overlapCount: number;
  exceedsMaxOverlap: boolean;
  acknowledged: boolean;
  onAcknowledgeChange: (v: boolean) => void;
  onSelectSuggestion: (time: string) => void;
}

function formatApptTime(dateStr: string, durationMin: number): string {
  const d = new Date(dateStr);
  const start = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const endMs = d.getTime() + durationMin * 60000;
  const e = new Date(endMs);
  const end = `${String(e.getHours()).padStart(2, "0")}:${String(e.getMinutes()).padStart(2, "0")}`;
  return `${start}-${end}`;
}

export function ConflictAlert({
  hasConflict,
  conflicts,
  suggestions,
  isOutsideWorkingHours,
  exceedsMaxOverlap,
  acknowledged,
  onAcknowledgeChange,
  onSelectSuggestion,
}: ConflictAlertProps) {
  if (!hasConflict && !isOutsideWorkingHours) return null;

  return (
    <div className="space-y-2">
      {isOutsideWorkingHours && (
        <Alert variant="default" className="border-yellow-500/40 bg-yellow-500/10">
          <Clock className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-xs text-yellow-700">
            Horário fora do expediente (07:00 – 20:00)
          </AlertDescription>
        </Alert>
      )}

      {exceedsMaxOverlap && (
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription className="text-xs">
            <strong>Limite de sobreposição excedido.</strong> Já existem 2+ agendamentos neste horário. Não é possível prosseguir.
          </AlertDescription>
        </Alert>
      )}

      {hasConflict && !exceedsMaxOverlap && (
        <Alert variant="default" className="border-orange-500/40 bg-orange-500/10">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="space-y-3">
            <p className="text-xs font-medium text-orange-700">
              Conflito de horário detectado ({conflicts.length} agendamento{conflicts.length > 1 ? "s" : ""})
            </p>

            <ul className="space-y-1">
              {conflicts.map((c) => (
                <li key={c.id} className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <span className="font-mono">{formatApptTime(c.date, c.duration_minutes)}</span>
                  <span>|</span>
                  <span className="font-medium">{c.patient_name}</span>
                  {c.type && <span className="text-muted-foreground">({c.type})</span>}
                </li>
              ))}
            </ul>

            {suggestions.length > 0 && (
              <div>
                <p className="text-[11px] font-medium text-muted-foreground mb-1.5">
                  Horários disponíveis próximos:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((s) => (
                    <Button
                      key={s.time}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs font-mono hover:bg-primary hover:text-primary-foreground"
                      onClick={() => onSelectSuggestion(s.time)}
                    >
                      {s.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1 border-t border-orange-500/20">
              <Checkbox
                id="ack-conflict"
                checked={acknowledged}
                onCheckedChange={(v) => onAcknowledgeChange(v === true)}
              />
              <Label htmlFor="ack-conflict" className="text-[11px] text-muted-foreground cursor-pointer">
                Estou ciente do conflito e desejo prosseguir
              </Label>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
