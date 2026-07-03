import { useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateAppointmentStatus } from "@/hooks/useAppointments";

const REASONS = [
  "Paciente desistiu",
  "Paciente remarcou",
  "Profissional indisponível",
  "Outro",
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  currentStatus: string;
}

export function CancelAppointmentDialog({ open, onOpenChange, appointmentId, currentStatus }: Props) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const updateStatus = useUpdateAppointmentStatus();

  const handleCancel = () => {
    updateStatus.mutate(
      {
        id: appointmentId,
        fromStatus: currentStatus,
        toStatus: "cancelada",
        notes: details || undefined,
        cancellationReason: reason || undefined,
      },
      {
        onSuccess: () => {
          setReason("");
          setDetails("");
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar Agendamento</AlertDialogTitle>
        </AlertDialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Motivo do cancelamento</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue placeholder="Selecione o motivo" />
              </SelectTrigger>
              <SelectContent>
                {REASONS.map((r) => (
                  <SelectItem key={r} value={r} className="text-sm">{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Detalhes (opcional)</Label>
            <Textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Informações adicionais..."
              className="min-h-[60px] text-sm resize-none"
            />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={handleCancel}
            disabled={updateStatus.isPending}
          >
            {updateStatus.isPending ? "Cancelando..." : "Confirmar Cancelamento"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
