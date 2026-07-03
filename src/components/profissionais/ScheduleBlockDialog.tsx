import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateScheduleBlock } from "@/hooks/useProfessionals";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  professionalId: string;
}

const BLOCK_TYPES = [
  { value: "vacation", label: "Férias" },
  { value: "conference", label: "Congresso" },
  { value: "day_off", label: "Folga" },
  { value: "sick_leave", label: "Doença" },
  { value: "other", label: "Outro" },
];

const ScheduleBlockDialog = ({ open, onOpenChange, professionalId }: Props) => {
  const { profile } = useAuth();
  const createBlock = useCreateScheduleBlock();
  const [form, setForm] = useState({
    block_type: "vacation",
    start_date: "",
    end_date: "",
    is_all_day: true,
    start_time: "",
    end_time: "",
    reason: "",
  });

  const handleSave = async () => {
    if (!form.start_date || !form.end_date) return;
    await createBlock.mutateAsync({
      professional_id: professionalId,
      clinic_id: profile?.clinic_id,
      block_type: form.block_type,
      start_date: form.start_date,
      end_date: form.end_date,
      is_all_day: form.is_all_day,
      start_time: form.is_all_day ? null : form.start_time || null,
      end_time: form.is_all_day ? null : form.end_time || null,
      reason: form.reason || null,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bloquear Agenda</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Tipo</Label>
            <Select value={form.block_type} onValueChange={v => setForm(p => ({ ...p, block_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{BLOCK_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Data Início *</Label>
              <Input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} />
            </div>
            <div>
              <Label>Data Fim *</Label>
              <Input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox checked={form.is_all_day} onCheckedChange={v => setForm(p => ({ ...p, is_all_day: !!v }))} />
            <Label>Dia todo</Label>
          </div>
          {!form.is_all_day && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Horário Início</Label>
                <Input type="time" value={form.start_time} onChange={e => setForm(p => ({ ...p, start_time: e.target.value }))} />
              </div>
              <div>
                <Label>Horário Fim</Label>
                <Input type="time" value={form.end_time} onChange={e => setForm(p => ({ ...p, end_time: e.target.value }))} />
              </div>
            </div>
          )}
          <div>
            <Label>Motivo</Label>
            <Textarea value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={createBlock.isPending || !form.start_date || !form.end_date}>
              {createBlock.isPending ? "Salvando..." : "Bloquear"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ScheduleBlockDialog;
