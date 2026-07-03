import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useCreateRecall } from "@/hooks/useRecalls";
import { RECALL_TYPES } from "@/types/dental";
import { useEffect } from "react";
import { format, addMonths } from "date-fns";

const schema = z.object({
  recall_type: z.string().min(1, "Selecione um tipo"),
  description: z.string().optional().or(z.literal("")),
  due_date: z.string().min(1, "Data é obrigatória"),
  interval_months: z.coerce.number().min(0, "Intervalo inválido"),
  notes: z.string().optional().or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

interface Props { open: boolean; onOpenChange: (open: boolean) => void; patientId: string; }

const RecallFormDialog = ({ open, onOpenChange, patientId }: Props) => {
  const createRecall = useCreateRecall();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { recall_type: "", description: "", due_date: "", interval_months: 6, notes: "" } });

  useEffect(() => {
    if (open) form.reset({ recall_type: "", description: "", due_date: format(addMonths(new Date(), 6), "yyyy-MM-dd"), interval_months: 6, notes: "" });
  }, [open, form]);

  const recallType = form.watch("recall_type");
  useEffect(() => {
    if (recallType) {
      const found = RECALL_TYPES.find((r) => r.value === recallType);
      if (found) { form.setValue("interval_months", found.interval); form.setValue("description", found.label); if (found.interval > 0) form.setValue("due_date", format(addMonths(new Date(), found.interval), "yyyy-MM-dd")); }
    }
  }, [recallType, form]);

  const handleSubmit = async (values: FormValues) => {
    await createRecall.mutateAsync({ patientId, recallType: values.recall_type, description: values.description, dueDate: values.due_date, intervalMonths: values.interval_months, notes: values.notes });
    onOpenChange(false); form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display">Agendar Recall</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField control={form.control} name="recall_type" render={({ field }) => (
              <FormItem><FormLabel>Tipo de Recall *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger></FormControl>
                  <SelectContent>{RECALL_TYPES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                </Select><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Descrição</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField control={form.control} name="due_date" render={({ field }) => (
                <FormItem><FormLabel>Data Prevista *</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="interval_months" render={({ field }) => (
                <FormItem><FormLabel>Intervalo (meses)</FormLabel><FormControl><Input type="number" min={0} {...field} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem><FormLabel>Observações</FormLabel><FormControl><Textarea {...field} placeholder="Notas adicionais..." rows={2} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={createRecall.isPending}>{createRecall.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Agendar Recall</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default RecallFormDialog;
