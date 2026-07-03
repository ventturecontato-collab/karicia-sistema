import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Play, CheckCircle, XCircle, Trash2 } from "lucide-react";
import { PROCEDURE_PRIORITIES } from "@/types/dental";
import type { TreatmentPlanProcedure } from "@/types/dental";

interface ProcedureRowProps {
  procedure: TreatmentPlanProcedure;
  onStatusChange: (id: string, status: string) => void;
  onDelete: (id: string) => void;
}

const STATUS_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pendente: { label: "Pendente", variant: "secondary" },
  em_andamento: { label: "Em Andamento", variant: "default" },
  concluido: { label: "Concluído", variant: "outline" },
  cancelado: { label: "Cancelado", variant: "destructive" },
};

const ProcedureRow = ({ procedure, onStatusChange, onDelete }: ProcedureRowProps) => {
  const statusInfo = STATUS_BADGES[procedure.status] || STATUS_BADGES.pendente;
  const priorityInfo = PROCEDURE_PRIORITIES[procedure.priority];
  const value = Number(procedure.value) || 0;

  return (
    <div className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium">{procedure.procedure_name}</span>
          {procedure.tooth_number && (
            <span className="text-xs text-muted-foreground font-mono">Dente {procedure.tooth_number}{procedure.tooth_face && ` (${procedure.tooth_face})`}</span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <Badge variant={statusInfo.variant} className="text-[10px] h-5">{statusInfo.label}</Badge>
          {priorityInfo && procedure.priority !== "normal" && (
            <Badge variant={priorityInfo.color as any} className="text-[10px] h-5">{priorityInfo.label}</Badge>
          )}
          <span className="text-xs text-muted-foreground">Fase {procedure.phase}</span>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="font-medium">R$ {value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {procedure.status === "pendente" && <DropdownMenuItem onClick={() => onStatusChange(procedure.id, "em_andamento")}><Play className="mr-2 h-3.5 w-3.5" /> Iniciar</DropdownMenuItem>}
          {(procedure.status === "pendente" || procedure.status === "em_andamento") && <DropdownMenuItem onClick={() => onStatusChange(procedure.id, "concluido")}><CheckCircle className="mr-2 h-3.5 w-3.5" /> Concluir</DropdownMenuItem>}
          {procedure.status !== "cancelado" && procedure.status !== "concluido" && <DropdownMenuItem onClick={() => onStatusChange(procedure.id, "cancelado")}><XCircle className="mr-2 h-3.5 w-3.5" /> Cancelar</DropdownMenuItem>}
          <DropdownMenuItem onClick={() => onDelete(procedure.id)} className="text-destructive"><Trash2 className="mr-2 h-3.5 w-3.5" /> Remover</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default ProcedureRow;
