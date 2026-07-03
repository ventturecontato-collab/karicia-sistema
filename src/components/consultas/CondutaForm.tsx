import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface CondutaFormProps {
  conduct: string;
  orientations: string;
  returnNeeded: boolean;
  returnDate: string | null;
  examsRequested: boolean;
  examRequests: string;
  onChange: (field: string, value: any) => void;
  readOnly?: boolean;
}

const CondutaForm = ({
  conduct,
  orientations,
  returnNeeded,
  returnDate,
  examsRequested,
  examRequests,
  onChange,
  readOnly,
}: CondutaFormProps) => {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label className="font-semibold">Conduta Médica</Label>
        <Textarea
          value={conduct || ""}
          onChange={(e) => onChange("conduct", e.target.value)}
          placeholder="Descreva a conduta médica..."
          rows={4}
          readOnly={readOnly}
        />
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">Orientações ao Paciente</Label>
        <Textarea
          value={orientations || ""}
          onChange={(e) => onChange("patient_orientations", e.target.value)}
          placeholder="Orientações para o paciente..."
          rows={3}
          readOnly={readOnly}
        />
      </div>

      {/* Return */}
      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id="returnNeeded"
            checked={returnNeeded}
            onCheckedChange={(v) => onChange("return_needed", !!v)}
            disabled={readOnly}
          />
          <Label htmlFor="returnNeeded" className="font-medium">Necessário retorno</Label>
        </div>
        {returnNeeded && (
          <div className="ml-6 space-y-2">
            <Label className="text-sm">Data sugerida para retorno</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full max-w-xs justify-start gap-2 font-normal" disabled={readOnly}>
                  <CalendarDays className="h-4 w-4" />
                  {returnDate ? format(new Date(returnDate), "dd/MM/yyyy") : "Selecionar data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={returnDate ? new Date(returnDate) : undefined}
                  onSelect={(d) => onChange("return_date", d ? format(d, "yyyy-MM-dd") : null)}
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>

      {/* Exams */}
      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id="examsRequested"
            checked={examsRequested}
            onCheckedChange={(v) => onChange("exams_requested", !!v)}
            disabled={readOnly}
          />
          <Label htmlFor="examsRequested" className="font-medium">Solicitar exames</Label>
        </div>
        {examsRequested && (
          <div className="ml-6">
            <Textarea
              value={examRequests || ""}
              onChange={(e) => onChange("exam_requests", e.target.value)}
              placeholder="Liste os exames solicitados..."
              rows={3}
              readOnly={readOnly}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default CondutaForm;
