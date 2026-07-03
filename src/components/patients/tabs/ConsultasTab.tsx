import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Calendar, ChevronDown, ChevronUp, ClipboardList, ExternalLink } from "lucide-react";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/utils/formatters";

const statusColors: Record<string, string> = {
  realizada: "bg-success text-success-foreground",
  agendada: "bg-info text-info-foreground",
  cancelada: "bg-destructive text-destructive-foreground",
  confirmada: "bg-primary text-primary-foreground",
};

const ConsultasTab = ({ patient, onNewConsulta }: { patient: PatientRow; onNewConsulta: () => void }) => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: appointments = [] } = useQuery({
    queryKey: ["patient_appointments", patient.id, period],
    queryFn: async () => {
      let query = supabase.from("appointments").select("*").eq("patient_id", patient.id).order("date", { ascending: false });
      if (period !== "all") {
        const d = new Date();
        if (period === "30d") d.setDate(d.getDate() - 30);
        else if (period === "3m") d.setMonth(d.getMonth() - 3);
        else if (period === "6m") d.setMonth(d.getMonth() - 6);
        else if (period === "1y") d.setFullYear(d.getFullYear() - 1);
        query = query.gte("date", d.toISOString());
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: consultations = [] } = useQuery({
    queryKey: ["patient_consultations", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("consultations").select("*").eq("patient_id", patient.id);
      if (error) throw error;
      return data || [];
    },
  });

  const getConsultation = (appointmentId: string) => consultations.find((c: any) => c.appointment_id === appointmentId);

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-display font-semibold">Consultas</h3>
          <Badge variant="secondary">{appointments.length} consulta{appointments.length !== 1 ? "s" : ""}</Badge>
        </div>
        <div className="flex gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tudo</SelectItem>
              <SelectItem value="30d">Últimos 30 dias</SelectItem>
              <SelectItem value="3m">3 meses</SelectItem>
              <SelectItem value="6m">6 meses</SelectItem>
              <SelectItem value="1y">1 ano</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={onNewConsulta} className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Nova Consulta</Button>
        </div>
      </div>

      {appointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <ClipboardList className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhuma consulta registrada.</p>
        </div>
      ) : (
        <div className="relative ml-4 border-l-2 border-border pl-6 space-y-4">
          {appointments.map((apt: any) => {
            const consultation = getConsultation(apt.id);
            const expanded = expandedId === apt.id;
            return (
              <div key={apt.id} className="relative">
                <div className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" />
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm font-medium">{formatDate(apt.date)}</span>
                          <Badge className={`text-xs ${statusColors[apt.status] || ""}`}>{apt.status}</Badge>
                        </div>
                        {apt.type && <p className="text-xs text-muted-foreground">{apt.type}</p>}
                        {apt.notes && <p className="text-sm text-muted-foreground line-clamp-2">{apt.notes}</p>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => setExpandedId(expanded ? null : apt.id)}>
                        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </div>
                    {expanded && consultation && (
                      <div className="mt-3 rounded-md bg-muted/50 p-3 space-y-2 text-sm">
                        {consultation.chief_complaint && <div><span className="text-muted-foreground">Queixa: </span>{consultation.chief_complaint}</div>}
                        {consultation.notes && <div><span className="text-muted-foreground">Notas: </span><span className="whitespace-pre-wrap">{consultation.notes}</span></div>}
                        {consultation.exam_requests && <div><span className="text-muted-foreground">Exames: </span>{consultation.exam_requests}</div>}
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2 gap-1.5"
                          onClick={() => navigate(`/consultas/${consultation.id}`)}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Ver Historico Completo
                        </Button>
                      </div>
                    )}
                    {expanded && !consultation && (
                      <p className="mt-3 text-xs text-muted-foreground">Nenhum registro de consulta vinculado a este agendamento.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ConsultasTab;
