import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Plus, X, Star } from "lucide-react";

interface Diagnosis {
  code: string;
  description: string;
  isPrimary: boolean;
}

interface DiagnosticoFormProps {
  diagnoses: Diagnosis[];
  onChange: (diagnoses: Diagnosis[]) => void;
  readOnly?: boolean;
}

// Common CID-10 codes
const COMMON_CIDS: Array<{ code: string; description: string }> = [
  { code: "J06.9", description: "Infecção aguda das vias aéreas superiores" },
  { code: "J11", description: "Influenza (gripe)" },
  { code: "I10", description: "Hipertensão essencial (primária)" },
  { code: "E11", description: "Diabetes mellitus tipo 2" },
  { code: "M54.5", description: "Dor lombar baixa" },
  { code: "K29.7", description: "Gastrite não especificada" },
  { code: "J45", description: "Asma" },
  { code: "F32", description: "Episódio depressivo" },
  { code: "F41.1", description: "Ansiedade generalizada" },
  { code: "N39.0", description: "Infecção do trato urinário" },
  { code: "R51", description: "Cefaleia" },
  { code: "R10.4", description: "Dor abdominal" },
  { code: "R05", description: "Tosse" },
  { code: "R50.9", description: "Febre não especificada" },
  { code: "M79.1", description: "Mialgia" },
  { code: "L30.9", description: "Dermatite não especificada" },
  { code: "H10.9", description: "Conjuntivite" },
  { code: "J02.9", description: "Faringite aguda" },
  { code: "K21.0", description: "Refluxo gastroesofágico" },
  { code: "E78.5", description: "Hiperlipidemia" },
  { code: "I20.0", description: "Angina instável" },
  { code: "E03.9", description: "Hipotireoidismo" },
  { code: "B34.9", description: "Infecção viral não especificada" },
  { code: "R42", description: "Tontura e vertigem" },
  { code: "G43.9", description: "Enxaqueca" },
];

const DiagnosticoForm = ({ diagnoses, onChange, readOnly }: DiagnosticoFormProps) => {
  const [search, setSearch] = useState("");

  const filtered = search.length >= 2
    ? COMMON_CIDS.filter(
        (c) =>
          c.code.toLowerCase().includes(search.toLowerCase()) ||
          c.description.toLowerCase().includes(search.toLowerCase())
      ).filter((c) => !diagnoses.some((d) => d.code === c.code))
    : [];

  const addDiagnosis = (code: string, description: string) => {
    onChange([...diagnoses, { code, description, isPrimary: diagnoses.length === 0 }]);
    setSearch("");
  };

  const removeDiagnosis = (code: string) => {
    const updated = diagnoses.filter((d) => d.code !== code);
    if (updated.length > 0 && !updated.some((d) => d.isPrimary)) {
      updated[0].isPrimary = true;
    }
    onChange(updated);
  };

  const togglePrimary = (code: string) => {
    onChange(diagnoses.map((d) => ({ ...d, isPrimary: d.code === code })));
  };

  return (
    <div className="space-y-4">
      <Label className="font-semibold">Hipóteses Diagnósticas (CID-10)</Label>

      {/* Current diagnoses */}
      {diagnoses.length > 0 && (
        <div className="space-y-2">
          {diagnoses.map((d) => (
            <div key={d.code} className="flex items-center gap-2 rounded-lg border bg-card p-3">
              <button
                onClick={() => !readOnly && togglePrimary(d.code)}
                className={`shrink-0 ${d.isPrimary ? "text-warning" : "text-muted-foreground/30"}`}
                disabled={readOnly}
                title={d.isPrimary ? "Diagnóstico principal" : "Marcar como principal"}
              >
                <Star className="h-4 w-4" fill={d.isPrimary ? "currentColor" : "none"} />
              </button>
              <div className="flex-1">
                <span className="font-mono text-sm font-medium text-primary">{d.code}</span>
                <span className="ml-2 text-sm">{d.description}</span>
              </div>
              {d.isPrimary && <Badge variant="outline" className="text-xs">Principal</Badge>}
              {!readOnly && (
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => removeDiagnosis(d.code)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      {!readOnly && (
        <div className="space-y-2">
          <div className="relative">
            <Plus className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar CID: código ou descrição..."
              className="pl-9"
            />
          </div>
          {filtered.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border">
              {filtered.slice(0, 10).map((c) => (
                <button
                  key={c.code}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50"
                  onClick={() => addDiagnosis(c.code, c.description)}
                >
                  <span className="font-mono text-xs font-medium text-primary">{c.code}</span>
                  <span>{c.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DiagnosticoForm;
