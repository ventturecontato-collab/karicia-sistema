import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, Check, X, Plus, Bell } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/utils/formatters";
import { toast } from "sonner";
import { usePatientRecalls, useUpdateRecallStatus, useDeleteRecall } from "@/hooks/useRecalls";
import { pushAppointmentToGoogle } from "@/hooks/useGoogleCalendar";
import { RECALL_TYPES } from "@/types/dental";
import RecallFormDialog from "@/components/recalls/RecallFormDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const AgendamentosTab = ({ patient }: { patient: PatientRow }) => {
  const qc = useQueryClient();
  const [recallOpen, setRecallOpen] = useState(false);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const { data: recalls = [] } = usePatientRecalls(patient.id);
  const updateRecallStatus = useUpdateRecallStatus();
  const deleteRecall = useDeleteRecall();

  const { data: appointments = [] } = useQuery({
    queryKey: ["patient_future_appointments", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("patient_id", patient.id)
        .gte("date", new Date().toISOString())
        .in("status", ["agendada", "confirmada"])
        .order("date", { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data, error } = await supabase
        .from("appointments")
        .update({ status })
        .eq("id", id)
        .select("clinic_id")
        .single();
      if (error) throw error;

      if (data?.clinic_id) {
        pushAppointmentToGoogle(data.clinic_id, id).then((result) => {
          if (!result.synced && result.error) {
            toast.warning(
              "Status atualizado, mas falhou ao sincronizar com Google Calendar.",
            );
          }
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient_future_appointments"] });
      toast.success("Status atualizado!");
    },
  });

  const nextAppointment = appointments[0];
  const futureAppointments = appointments.slice(1);

  return (
    <div className="space-y-4 pt-4">
      <h3 className="font-display font-semibold">Agendamentos Futuros</h3>

      {appointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <Calendar className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhum agendamento futuro.</p>
        </div>
      ) : (
        <>
          {nextAppointment && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="default">Próxima Consulta</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-lg font-display font-bold">{formatDate(nextAppointment.date)}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(nextAppointment.date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      {nextAppointment.type && ` • ${nextAppointment.type}`}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" className="gap-1 text-success" onClick={() => updateStatus.mutate({ id: nextAppointment.id, status: "confirmada" })}>
                      <Check className="h-3.5 w-3.5" /> Confirmar
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1 text-destructive" onClick={() => setCancelId(nextAppointment.id)}>
                      <X className="h-3.5 w-3.5" /> Cancelar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {futureAppointments.length > 0 && (
            <div className="space-y-2">
              {futureAppointments.map((apt: any) => (
                <Card key={apt.id}>
                  <CardContent className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{formatDate(apt.date)}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(apt.date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                          {apt.type && ` • ${apt.type}`}
                        </p>
                      </div>
                    </div>
                    <Badge variant={apt.status === "confirmada" ? "default" : "secondary"}>{apt.status}</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
      {/* Recalls Section */}
      <div className="mt-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold flex items-center gap-2">
            <Bell className="h-4 w-4" /> Recalls (Retornos)
          </h3>
          <Button size="sm" variant="outline" onClick={() => setRecallOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Novo Recall
          </Button>
        </div>

        {recalls.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-8 text-center">
            <Bell className="mb-2 h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">Nenhum recall agendado.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recalls.map((recall: any) => {
              const recallInfo = RECALL_TYPES.find((r) => r.value === recall.recall_type);
              const isOverdue = new Date(recall.due_date) < new Date() && recall.status === "pendente";
              return (
                <Card key={recall.id} className={isOverdue ? "border-destructive/50" : ""}>
                  <CardContent className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <Bell className={`h-4 w-4 ${isOverdue ? "text-destructive" : "text-muted-foreground"}`} />
                      <div>
                        <p className="text-sm font-medium">{recallInfo?.label || recall.recall_type}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(recall.due_date)}
                          {recall.description && ` • ${recall.description}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={isOverdue ? "destructive" : recall.status === "realizado" ? "outline" : "secondary"}>
                        {isOverdue ? "Atrasado" : recall.status}
                      </Badge>
                      {recall.status === "pendente" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs gap-1"
                          onClick={() => updateRecallStatus.mutate({ id: recall.id, status: "realizado", patientId: patient.id })}
                        >
                          <Check className="h-3 w-3" /> Realizado
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <RecallFormDialog open={recallOpen} onOpenChange={setRecallOpen} patientId={patient.id} />

      <AlertDialog open={!!cancelId} onOpenChange={(open) => { if (!open) setCancelId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar agendamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O agendamento será marcado como cancelado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (cancelId) updateStatus.mutate({ id: cancelId, status: "cancelada" });
                setCancelId(null);
              }}
            >
              Confirmar Cancelamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AgendamentosTab;
