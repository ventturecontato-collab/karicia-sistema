import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useCreateTreatmentPlan, useUpdateTreatmentPlan } from "@/hooks/useTreatmentPlans";
import type { TreatmentPlan } from "@/types/dental";
import { useEffect } from "react";

const schema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional().or(z.literal("")),
});
type FormValues = z.infer<typeof schema>;

interface Props { open: boolean; onOpenChange: (open: boolean) => void; patientId: string; plan?: TreatmentPlan | null; }

const TreatmentPlanDialog = ({ open, onOpenChange, patientId, plan }: Props) => {
  const isEditing = !!plan;
  const createPlan = useCreateTreatmentPlan();
  const updatePlan = useUpdateTreatmentPlan();
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: "", description: "" } });

  useEffect(() => {
    if (plan && open) form.reset({ name: plan.name, description: plan.description || "" });
    else if (!plan && open) form.reset({ name: "Plano de Tratamento", description: "" });
  }, [plan, open, form]);

  const handleSubmit = async (values: FormValues) => {
    if (isEditing && plan) await updatePlan.mutateAsync({ id: plan.id, name: values.name, description: values.description || null } as any);
    else await createPlan.mutateAsync({ patientId, name: values.name, description: values.description });
    onOpenChange(false); form.reset();
  };

  const isPending = createPlan.isPending || updatePlan.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display">{isEditing ? "Editar Plano" : "Novo Plano de Tratamento"}</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem><FormLabel>Nome do Plano *</FormLabel><FormControl><Input {...field} placeholder="Ex: Reabilitação oral completa" /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Descrição</FormLabel><FormControl><Textarea {...field} placeholder="Observações sobre o plano..." rows={3} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={isPending}>{isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{isEditing ? "Salvar" : "Criar Plano"}</Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TreatmentPlanDialog;
