import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Plus, CheckCircle, ArrowRight } from "lucide-react";
import { TREATMENT_PLAN_STATUSES } from "@/types/dental";
import type { TreatmentPlan, TreatmentPlanProcedure } from "@/types/dental";
import { useUpdateTreatmentPlanStatus, useUpdateProcedureStatus, useDeletePlanProcedure } from "@/hooks/useTreatmentPlans";
import ProcedureRow from "./ProcedureRow";
import AddProcedureDialog from "./AddProcedureDialog";

interface Props { plan: TreatmentPlan & { treatment_plan_procedures: TreatmentPlanProcedure[] }; patientId: string; }

const NEXT_STATUS: Record<string, string> = { rascunho: "proposto", proposto: "aprovado", aprovado: "em_andamento", em_andamento: "concluido" };
const NEXT_LABEL: Record<string, string> = { rascunho: "Propor ao Paciente", proposto: "Aprovar Plano", aprovado: "Iniciar Tratamento", em_andamento: "Concluir Tratamento" };

const TreatmentPlanDetail = ({ plan, patientId }: Props) => {
  const [addOpen, setAddOpen] = useState(false);
  const updateStatus = useUpdateTreatmentPlanStatus();
  const updateProcStatus = useUpdateProcedureStatus();
  const deleteProc = useDeletePlanProcedure();

  const procedures = plan.treatment_plan_procedures || [];
  const statusInfo = TREATMENT_PLAN_STATUSES[plan.status];

  const { progress, completedCount, totalCount } = useMemo(() => {
    const active = procedures.filter((p) => p.status !== "cancelado");
    const completed = active.filter((p) => p.status === "concluido");
    return { progress: active.length > 0 ? (completed.length / active.length) * 100 : 0, completedCount: completed.length, totalCount: active.length };
  }, [procedures]);

  const groupedByPhase = useMemo(() => {
    const map = new Map<number, TreatmentPlanProcedure[]>();
    procedures.sort((a, b) => a.sort_order - b.sort_order).forEach((p) => { const phase = p.phase || 1; if (!map.has(phase)) map.set(phase, []); map.get(phase)!.push(p); });
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [procedures]);

  const totalValue = Number(plan.total_value) || 0;
  const discountValue = Number(plan.discount_value) || 0;
  const finalValue = Number(plan.final_value) || totalValue - discountValue;
  const nextStatus = NEXT_STATUS[plan.status];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1"><CardTitle className="text-base">{plan.name}</CardTitle>{plan.description && <p className="text-xs text-muted-foreground">{plan.description}</p>}</div>
          <Badge variant={statusInfo?.color as any || "secondary"}>{statusInfo?.label || plan.status}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs"><span className="text-muted-foreground">Progresso</span><span className="font-medium">{completedCount}/{totalCount} procedimentos</span></div>
          <Progress value={progress} className="h-2" />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center rounded-md bg-muted/30 p-3">
          <div><p className="text-[10px] text-muted-foreground">Subtotal</p><p className="text-sm font-semibold">R$ {totalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>
          <div><p className="text-[10px] text-muted-foreground">Desconto</p><p className="text-sm font-semibold text-red-500">- R$ {discountValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>
          <div><p className="text-[10px] text-muted-foreground">Total</p><p className="text-sm font-bold text-primary">R$ {finalValue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p></div>
        </div>
        {groupedByPhase.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum procedimento adicionado.</p>
        ) : (
          <div className="space-y-3">
            {groupedByPhase.map(([phase, procs]) => (
              <div key={phase} className="space-y-1.5">
                <h5 className="text-xs font-semibold text-muted-foreground">Fase {phase}</h5>
                {procs.map((proc) => <ProcedureRow key={proc.id} procedure={proc} onStatusChange={(id, status) => updateProcStatus.mutate({ id, status, planId: plan.id })} onDelete={(id) => deleteProc.mutate({ id, planId: plan.id })} />)}
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 pt-2 border-t flex-wrap">
          {plan.status !== "concluido" && plan.status !== "cancelado" && (
            <Button size="sm" variant="outline" onClick={() => setAddOpen(true)} className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Procedimento</Button>
          )}
          {nextStatus && (
            <Button size="sm" onClick={() => updateStatus.mutate({ id: plan.id, status: nextStatus as any, patientId })} disabled={updateStatus.isPending} className="gap-1.5 ml-auto">
              {nextStatus === "concluido" ? <CheckCircle className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}{NEXT_LABEL[plan.status]}
            </Button>
          )}
        </div>
        <AddProcedureDialog open={addOpen} onOpenChange={setAddOpen} planId={plan.id} />
      </CardContent>
    </Card>
  );
};

export default TreatmentPlanDetail;
