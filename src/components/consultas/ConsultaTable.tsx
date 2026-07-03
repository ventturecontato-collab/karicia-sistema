import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Play } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { CONSULTATION_STATUS_CONFIG, type ConsultationWithDetails } from "@/hooks/useConsultations";

interface ConsultaTableProps {
  consultations: ConsultationWithDetails[];
  onStartAttendance?: (id: string) => void;
}

const ConsultaTable = ({ consultations, onStartAttendance }: ConsultaTableProps) => {
  const navigate = useNavigate();

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Hora</TableHead>
            <TableHead>Paciente</TableHead>
            <TableHead>Profissional</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Pagamento</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {consultations.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                Nenhuma consulta encontrada
              </TableCell>
            </TableRow>
          )}
          {consultations.map((c) => {
            const apptDate = c.appointment?.date ? parseISO(c.appointment.date) : null;
            const statusCfg = CONSULTATION_STATUS_CONFIG[c.status] || CONSULTATION_STATUS_CONFIG.pendente;
            return (
              <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/consultas/${c.id}`)}>
                <TableCell>{apptDate ? format(apptDate, "dd/MM/yyyy") : "-"}</TableCell>
                <TableCell>{apptDate ? format(apptDate, "HH:mm") : "-"}</TableCell>
                <TableCell className="font-medium">{c.patient?.full_name || "-"}</TableCell>
                <TableCell>{c.professional?.name || "-"}</TableCell>
                <TableCell>
                  <Badge className={`${statusCfg.bgClass} border-0`}>{statusCfg.label}</Badge>
                </TableCell>
                <TableCell>
                  {c.value != null ? `R$ ${c.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-"}
                </TableCell>
                <TableCell>
                  <span className={c.payment_status === "pago" ? "text-success" : c.payment_status === "pendente" ? "text-destructive" : "text-primary"}>
                    {c.payment_status === "pago" ? "Pago" : c.payment_status === "plano_saude" ? "Plano" : "Pendente"}
                  </span>
                </TableCell>
                <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-1">
                    {(c.status === "pendente" || c.status === "confirmada") && (
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onStartAttendance?.(c.id)}>
                        <Play className="h-4 w-4" />
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => navigate(`/consultas/${c.id}`)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default ConsultaTable;
