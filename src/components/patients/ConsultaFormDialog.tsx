import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import type { PatientRow } from "@/hooks/usePatients";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { pushAppointmentToGoogle } from "@/hooks/useGoogleCalendar";

const schema = z.object({
  date: z.date({ required_error: "Data é obrigatória" }),
  time: z.string().min(1, "Horário é obrigatório"),
  type: z.string().optional(),
  status: z.string().default("agendada"),
  notes: z.string().optional(),
  chief_complaint: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: PatientRow;
}

const ConsultaFormDialog = ({ open, onOpenChange, patient }: Props) => {
  const { user, profile } = useAuth();
  const qc = useQueryClient();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      time: "09:00",
      status: "agendada",
      notes: "",
      chief_complaint: "",
      type: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!profile?.clinic_id || !user) throw new Error("Sem clínica");
      const dateTime = new Date(values.date);
      const [h, m] = values.time.split(":").map(Number);
      dateTime.setHours(h, m, 0, 0);

      const { data: apt, error } = await supabase.from("appointments").insert({
        patient_id: patient.id,
        clinic_id: profile.clinic_id,
        professional_id: user.id,
        date: dateTime.toISOString(),
        status: values.status,
        type: values.type || null,
        notes: values.notes || null,
      }).select().single();
      if (error) throw error;

      // If realizada, create consultation record
      if (values.status === "realizada" && (values.chief_complaint || values.notes)) {
        await supabase.from("consultations").insert({
          appointment_id: apt.id,
          clinic_id: profile.clinic_id,
          chief_complaint: values.chief_complaint || null,
          notes: values.notes || null,
        });
      }

      // Sync futuros p/ Google Calendar (retornos, agendadas, confirmadas).
      // Consultas ja realizadas nao precisam ir pro calendario.
      if (values.status !== "realizada") {
        pushAppointmentToGoogle(profile.clinic_id, apt.id).then((result) => {
          if (!result.synced && result.error) {
            toast.warning(
              "Consulta salva, mas falhou ao sincronizar com Google Calendar.",
            );
          }
        });
      }

      return apt;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient_appointments"] });
      qc.invalidateQueries({ queryKey: ["patient_future_appointments"] });
      qc.invalidateQueries({ queryKey: ["patient_consultations"] });
      onOpenChange(false);
      form.reset();
      toast.success("Consulta registrada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const status = form.watch("status");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Nova Consulta — {patient.full_name}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField control={form.control} name="date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data *</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {field.value ? format(field.value, "dd/MM/yyyy") : "Selecionar"}
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={field.value} onSelect={field.onChange} locale={ptBR} />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="time" render={({ field }) => (
                <FormItem>
                  <FormLabel>Horário *</FormLabel>
                  <FormControl><Input type="time" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="type" render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo</FormLabel>
                <Select value={field.value || ""} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Selecionar tipo" /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="Avaliação Inicial">Avaliação Inicial</SelectItem>
                    <SelectItem value="Restauração">Restauração</SelectItem>
                    <SelectItem value="Tratamento de Canal">Tratamento de Canal</SelectItem>
                    <SelectItem value="Extração">Extração</SelectItem>
                    <SelectItem value="Limpeza / Profilaxia">Limpeza / Profilaxia</SelectItem>
                    <SelectItem value="Ortodontia">Ortodontia</SelectItem>
                    <SelectItem value="Implante">Implante</SelectItem>
                    <SelectItem value="Clareamento">Clareamento</SelectItem>
                    <SelectItem value="Prótese">Prótese</SelectItem>
                    <SelectItem value="Periodontia">Periodontia</SelectItem>
                    <SelectItem value="Cirurgia Oral">Cirurgia Oral</SelectItem>
                    <SelectItem value="Urgência">Urgência</SelectItem>
                    <SelectItem value="Retorno">Retorno</SelectItem>
                    <SelectItem value="Manutenção">Manutenção</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="status" render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="agendada">Agendada</SelectItem>
                    <SelectItem value="confirmada">Confirmada</SelectItem>
                    <SelectItem value="realizada">Realizada</SelectItem>
                    <SelectItem value="cancelada">Cancelada</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            {status === "realizada" && (
              <FormField control={form.control} name="chief_complaint" render={({ field }) => (
                <FormItem>
                  <FormLabel>Queixa principal</FormLabel>
                  <FormControl><Input {...field} placeholder="Motivo da consulta" /></FormControl>
                </FormItem>
              )} />
            )}
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormLabel>{status === "realizada" ? "Notas da consulta" : "Observações"}</FormLabel>
                <FormControl><Textarea {...field} placeholder="Anotações..." /></FormControl>
              </FormItem>
            )} />
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Consulta
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default ConsultaFormDialog;
