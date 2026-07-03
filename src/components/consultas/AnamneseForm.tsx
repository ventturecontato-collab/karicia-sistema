import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AnamneseFormProps {
  data: {
    chief_complaint: string;
    history_current_disease: string;
    past_history: string;
    current_medications: string;
    allergies: string;
  };
  onChange: (field: string, value: string) => void;
  readOnly?: boolean;
}

const AnamneseForm = ({ data, onChange, readOnly }: AnamneseFormProps) => {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label className="font-semibold">Queixa Principal</Label>
        <Textarea
          value={data.chief_complaint || ""}
          onChange={(e) => onChange("chief_complaint", e.target.value)}
          placeholder="Descreva a queixa principal do paciente..."
          rows={3}
          readOnly={readOnly}
        />
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">História da Doença Atual (HDA)</Label>
        <Textarea
          value={data.history_current_disease || ""}
          onChange={(e) => onChange("history_current_disease", e.target.value)}
          placeholder="Descreva a história da doença atual..."
          rows={4}
          readOnly={readOnly}
        />
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">Antecedentes</Label>
        <Textarea
          value={data.past_history || ""}
          onChange={(e) => onChange("past_history", e.target.value)}
          placeholder="Antecedentes pessoais e familiares..."
          rows={3}
          readOnly={readOnly}
        />
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">Medicamentos em Uso</Label>
        <Textarea
          value={data.current_medications || ""}
          onChange={(e) => onChange("current_medications", e.target.value)}
          placeholder="Liste os medicamentos em uso..."
          rows={3}
          readOnly={readOnly}
        />
      </div>

      <div className="space-y-2">
        <Label className="font-semibold">Alergias</Label>
        <Textarea
          value={data.allergies || ""}
          onChange={(e) => onChange("allergies", e.target.value)}
          placeholder="Alergias conhecidas..."
          rows={2}
          readOnly={readOnly}
        />
      </div>
    </div>
  );
};

export default AnamneseForm;
