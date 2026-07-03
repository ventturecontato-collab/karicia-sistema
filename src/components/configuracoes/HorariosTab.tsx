import { useEffect, useState } from "react";
import { Save, Loader2, Clock } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  useBusinessHours,
  useUpdateBusinessHours,
  WEEKDAY_LABELS,
  type BusinessHours,
} from "@/hooks/useBusinessHours";

const HorariosTab = () => {
  const { data: hours, isLoading } = useBusinessHours();
  const update = useUpdateBusinessHours();
  const [draft, setDraft] = useState<BusinessHours | null>(null);

  useEffect(() => {
    if (hours) setDraft(hours.map((d) => ({ ...d })));
  }, [hours]);

  const setDay = (i: number, patch: Partial<BusinessHours[number]>) => {
    setDraft((prev) => (prev ? prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)) : prev));
  };

  const dirty = !!hours && !!draft && JSON.stringify(hours) !== JSON.stringify(draft);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Clock className="h-5 w-5 text-primary" />
          Horários de funcionamento
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Defina os dias e horários em que a clínica atende.
        </p>
      </CardHeader>
      <CardContent>
        <div className="max-w-2xl space-y-2">
          {(draft ?? []).map((day, i) => (
            <div
              key={i}
              className={cn(
                "flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors",
                day.open ? "bg-card" : "bg-muted/40",
              )}
            >
              <div className="flex w-44 items-center gap-2.5">
                <Switch
                  checked={day.open}
                  onCheckedChange={(checked) => setDay(i, { open: checked })}
                  disabled={isLoading}
                />
                <span
                  className={cn(
                    "text-sm font-medium",
                    day.open ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {WEEKDAY_LABELS[i]}
                </span>
              </div>

              {day.open ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={day.start}
                    onChange={(e) => setDay(i, { start: e.target.value })}
                    className="w-[120px]"
                  />
                  <span className="text-sm text-muted-foreground">até</span>
                  <Input
                    type="time"
                    value={day.end}
                    onChange={(e) => setDay(i, { end: e.target.value })}
                    className="w-[120px]"
                  />
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Fechado</span>
              )}
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <Button
              onClick={() => draft && update.mutate(draft)}
              disabled={!dirty || update.isPending}
              className="gap-1.5"
            >
              {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HorariosTab;
