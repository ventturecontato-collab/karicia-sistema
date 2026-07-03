import { useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAgendaSettings,
  useUpdateAgendaSettings,
  type AgendaSettings,
} from "@/hooks/useAgendaSettings";

/**
 * Aba Configurações → Agenda. Edita o intervalo do grid de horários e o
 * primeiro dia da semana (persistidos em clinics.settings.agenda).
 */
const AgendaTab = () => {
  const { data: settings, isLoading } = useAgendaSettings();
  const updateMut = useUpdateAgendaSettings();

  const [slotInterval, setSlotInterval] = useState<AgendaSettings["slotInterval"]>(15);
  const [weekStartsOn, setWeekStartsOn] = useState<AgendaSettings["weekStartsOn"]>(1);

  useEffect(() => {
    if (settings) {
      setSlotInterval(settings.slotInterval);
      setWeekStartsOn(settings.weekStartsOn);
    }
  }, [settings]);

  const dirty =
    !!settings &&
    (settings.slotInterval !== slotInterval || settings.weekStartsOn !== weekStartsOn);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          Configurações da agenda
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Defina como o calendário se comporta para toda a clínica.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid max-w-xl gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="slot-interval" className="text-sm">
              Intervalo de tempo
            </Label>
            <Select
              value={String(slotInterval)}
              onValueChange={(v) =>
                setSlotInterval(Number(v) as AgendaSettings["slotInterval"])
              }
              disabled={isLoading}
            >
              <SelectTrigger id="slot-interval" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">15 minutos</SelectItem>
                <SelectItem value="30">30 minutos</SelectItem>
                <SelectItem value="60">60 minutos</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Granularidade dos horários ao criar um agendamento.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="week-start" className="text-sm">
              Primeiro dia da semana
            </Label>
            <Select
              value={String(weekStartsOn)}
              onValueChange={(v) =>
                setWeekStartsOn(Number(v) as AgendaSettings["weekStartsOn"])
              }
              disabled={isLoading}
            >
              <SelectTrigger id="week-start" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Segunda-feira</SelectItem>
                <SelectItem value="0">Domingo</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Define o início da semana nas visões Semana e Mês.
            </p>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => updateMut.mutate({ slotInterval, weekStartsOn })}
              disabled={!dirty || updateMut.isPending}
              className="gap-1.5"
            >
              {updateMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default AgendaTab;
