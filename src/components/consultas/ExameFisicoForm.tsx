import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useMemo } from "react";

interface ExameFisicoFormProps {
  vitalSigns: Record<string, any>;
  examGeneral: string;
  examSpecific: string;
  onVitalSignChange: (field: string, value: string) => void;
  onExamGeneralChange: (value: string) => void;
  onExamSpecificChange: (value: string) => void;
  readOnly?: boolean;
}

const ExameFisicoForm = ({
  vitalSigns,
  examGeneral,
  examSpecific,
  onVitalSignChange,
  onExamGeneralChange,
  onExamSpecificChange,
  readOnly,
}: ExameFisicoFormProps) => {
  const imc = useMemo(() => {
    const peso = parseFloat(vitalSigns.peso || "0");
    const altura = parseFloat(vitalSigns.altura || "0") / 100;
    if (peso > 0 && altura > 0) return (peso / (altura * altura)).toFixed(1);
    return null;
  }, [vitalSigns.peso, vitalSigns.altura]);

  return (
    <div className="space-y-6">
      {/* Vital Signs */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-foreground">Sinais Vitais</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Pressão Arterial (mmHg)</Label>
            <div className="flex gap-1 items-center">
              <Input
                value={vitalSigns.pa_sistolica || ""}
                onChange={(e) => onVitalSignChange("pa_sistolica", e.target.value)}
                placeholder="120"
                className="w-20"
                readOnly={readOnly}
              />
              <span className="text-muted-foreground">/</span>
              <Input
                value={vitalSigns.pa_diastolica || ""}
                onChange={(e) => onVitalSignChange("pa_diastolica", e.target.value)}
                placeholder="80"
                className="w-20"
                readOnly={readOnly}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Frequência Cardíaca (bpm)</Label>
            <Input
              value={vitalSigns.fc || ""}
              onChange={(e) => onVitalSignChange("fc", e.target.value)}
              placeholder="72"
              readOnly={readOnly}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Temperatura (°C)</Label>
            <Input
              value={vitalSigns.temperatura || ""}
              onChange={(e) => onVitalSignChange("temperatura", e.target.value)}
              placeholder="36.5"
              readOnly={readOnly}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Saturação O₂ (%)</Label>
            <Input
              value={vitalSigns.spo2 || ""}
              onChange={(e) => onVitalSignChange("spo2", e.target.value)}
              placeholder="98"
              readOnly={readOnly}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Peso (kg)</Label>
            <Input
              value={vitalSigns.peso || ""}
              onChange={(e) => onVitalSignChange("peso", e.target.value)}
              placeholder="70"
              readOnly={readOnly}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Altura (cm)</Label>
            <Input
              value={vitalSigns.altura || ""}
              onChange={(e) => onVitalSignChange("altura", e.target.value)}
              placeholder="170"
              readOnly={readOnly}
            />
          </div>
        </div>

        {imc && (
          <p className="mt-2 text-sm text-muted-foreground">
            IMC: <span className="font-medium text-foreground">{imc}</span>
          </p>
        )}
      </div>

      {/* General Exam */}
      <div className="space-y-2">
        <Label className="font-semibold">Exame Geral</Label>
        <Textarea
          value={examGeneral || ""}
          onChange={(e) => onExamGeneralChange(e.target.value)}
          placeholder="Descreva o exame físico geral..."
          rows={4}
          readOnly={readOnly}
        />
      </div>

      {/* Specific Exam */}
      <div className="space-y-2">
        <Label className="font-semibold">Exame Específico</Label>
        <Textarea
          value={examSpecific || ""}
          onChange={(e) => onExamSpecificChange(e.target.value)}
          placeholder="Descreva o exame específico..."
          rows={4}
          readOnly={readOnly}
        />
      </div>
    </div>
  );
};

export default ExameFisicoForm;
