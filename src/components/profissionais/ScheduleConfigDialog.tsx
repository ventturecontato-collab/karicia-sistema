import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useUpsertSchedules, type ScheduleRow } from "@/hooks/useProfessionals";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  professionalId: string;
  existingSchedules: ScheduleRow[];
}

const DAYS = [
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
];

const ScheduleConfigDialog = ({ open, onOpenChange, professionalId, existingSchedules }: Props) => {
  const { profile } = useAuth();
  const upsert = useUpsertSchedules();

  const [schedules, setSchedules] = useState<Record<number, { working: boolean; start: string; end: string; breakStart: string; breakEnd: string }>>({});

  useEffect(() => {
    const init: typeof schedules = {};
    DAYS.forEach(d => {
      const existing = existingSchedules.find(s => s.day_of_week === d.value);
      init[d.value] = {
        working: existing?.is_working ?? false,
        start: existing?.start_time?.slice(0, 5) || "08:00",
        end: existing?.end_time?.slice(0, 5) || "17:00",
        breakStart: existing?.break_start_time?.slice(0, 5) || "12:00",
        breakEnd: existing?.break_end_time?.slice(0, 5) || "13:00",
      };
    });
    setSchedules(init);
  }, [existingSchedules]);

  const handleSave = async () => {
    const rows = DAYS.map(d => ({
      professional_id: professionalId,
      clinic_id: profile?.clinic_id,
      day_of_week: d.value,
      is_working: schedules[d.value]?.working || false,
      start_time: schedules[d.value]?.working ? schedules[d.value].start + ":00" : null,
      end_time: schedules[d.value]?.working ? schedules[d.value].end + ":00" : null,
      break_start_time: schedules[d.value]?.working ? schedules[d.value].breakStart + ":00" : null,
      break_end_time: schedules[d.value]?.working ? schedules[d.value].breakEnd + ":00" : null,
    }));
    await upsert.mutateAsync(rows);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configurar Horários</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto">
          {DAYS.map(day => {
            const s = schedules[day.value] || { working: false, start: "08:00", end: "17:00", breakStart: "12:00", breakEnd: "13:00" };
            return (
              <div key={day.value} className="flex items-center gap-3 rounded-lg border p-3">
                <Checkbox checked={s.working} onCheckedChange={v => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], working: !!v } }))} />
                <span className="w-32 text-sm font-medium">{day.label}</span>
                {s.working && (
                  <div className="flex items-center gap-2 text-sm flex-wrap">
                    <Input type="time" value={s.start} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], start: e.target.value } }))} />
                    <span>às</span>
                    <Input type="time" value={s.end} className="w-28 h-8" onChange={e => setSchedules(prev => ({ ...prev, [day.value]: { ...prev[day.value], end: e.target.value } }))} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={upsert.isPending}>{upsert.isPending ? "Salvando..." : "Salvar Horários"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ScheduleConfigDialog;
