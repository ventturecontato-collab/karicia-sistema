import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useDebounce } from "@/hooks/useDebounce";

export interface Medication {
  name: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  notes: string;
}

export const emptyMed = (): Medication => ({
  name: "",
  dosage: "",
  route: "Oral",
  frequency: "",
  duration: "",
  notes: "",
});

interface MedicationSuggestion {
  id: string;
  name: string;
  active_ingredient: string | null;
  common_dosages: string[];
  default_route: string;
  category: string | null;
}

const ROUTES = ["Oral", "Intravenosa", "Intramuscular", "Subcutânea", "Tópica", "Retal", "Inalatória", "Sublingual", "Transdérmica"];

const FREQUENCY_SUGGESTIONS = ["1x/dia", "2x/dia", "3x/dia", "8/8h", "12/12h", "Se necessário"];
const DURATION_SUGGESTIONS = ["7 dias", "14 dias", "30 dias", "Uso contínuo"];

const ORIENTATION_TEMPLATES: { label: string; text: string }[] = [
  { label: "Orientações Gerais", text: "Tomar os medicamentos nos horários indicados. Em caso de reação adversa, suspender o uso e procurar atendimento médico." },
  { label: "Dieta e Hidratação", text: "Manter boa hidratação (mínimo 2L de água/dia). Evitar alimentos gordurosos e bebidas alcoólicas durante o tratamento." },
  { label: "Repouso", text: "Repouso relativo por 3 dias. Evitar esforços físicos intensos durante o período de tratamento." },
  { label: "Retorno", text: "Retornar para reavaliação em 15 dias ou antes se houver piora dos sintomas." },
];

interface PrescriptionEditorProps {
  medications: Medication[];
  setMedications: React.Dispatch<React.SetStateAction<Medication[]>>;
  generalNotes: string;
  setGeneralNotes: React.Dispatch<React.SetStateAction<string>>;
  patientName: string;
  patientCpf?: string | null;
  professionalName?: string;
  professionalSpecialty?: string | null;
  clinicName?: string;
  clinicCnpj?: string | null;
}

const PrescriptionEditor = ({
  medications,
  setMedications,
  generalNotes,
  setGeneralNotes,
  patientName,
  patientCpf,
  professionalName,
  professionalSpecialty,
  clinicName,
  clinicCnpj,
}: PrescriptionEditorProps) => {
  const [searchIndex, setSearchIndex] = useState<number | null>(null);
  const [medSearch, setMedSearch] = useState("");
  const debouncedSearch = useDebounce(medSearch, 300);
  const [suggestions, setSuggestions] = useState<MedicationSuggestion[]>([]);

  useEffect(() => {
    if (!debouncedSearch || debouncedSearch.length < 2) {
      setSuggestions([]);
      return;
    }
    supabase
      .from("medications_database" as any)
      .select("*")
      .ilike("name", `%${debouncedSearch}%`)
      .limit(8)
      .then(({ data }: any) => {
        setSuggestions((data || []) as MedicationSuggestion[]);
      });
  }, [debouncedSearch]);

  const selectMedSuggestion = (suggestion: MedicationSuggestion, index: number) => {
    setMedications((prev) =>
      prev.map((m, i) =>
        i === index
          ? { ...m, name: suggestion.name, dosage: suggestion.common_dosages?.[0] || "", route: suggestion.default_route || "Oral" }
          : m
      )
    );
    setSuggestions([]);
    setSearchIndex(null);
    setMedSearch("");
  };

  const updateMed = (index: number, field: keyof Medication, value: string) => {
    setMedications((prev) => prev.map((m, i) => (i === index ? { ...m, [field]: value } : m)));
    if (field === "name") {
      setSearchIndex(index);
      setMedSearch(value);
    }
  };

  const removeMed = (index: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== index));
  };

  const appendOrientation = (text: string) => {
    setGeneralNotes((prev) => (prev ? `${prev}\n\n${text}` : text));
  };

  return (
    <ScrollArea className="h-full pr-4">
      <div className="space-y-5 pb-4">
        {/* Patient & Professional summary */}
        <Card>
          <CardContent className="p-3 text-sm">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <span><strong>Paciente:</strong> {patientName}</span>
              {patientCpf && <span><strong>CPF:</strong> {patientCpf}</span>}
              {professionalName && <span><strong>Profissional:</strong> {professionalName}</span>}
              {professionalSpecialty && <span><strong>Espec.:</strong> {professionalSpecialty}</span>}
            </div>
            {clinicName && (
              <p className="text-xs text-muted-foreground mt-1">
                {clinicName}{clinicCnpj ? ` • CNPJ: ${clinicCnpj}` : ""}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Medications */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-base font-semibold">💊 Medicamentos (Rp/)</Label>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setMedications([...medications, emptyMed()])}>
              <Plus className="h-3.5 w-3.5" /> Adicionar
            </Button>
          </div>

          {medications.map((med, i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-muted-foreground">Medicamento #{i + 1}</span>
                  {medications.length > 1 && (
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeMed(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {/* Name with autocomplete */}
                  <div className="space-y-1.5 relative">
                    <Label className="text-xs">Nome *</Label>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input className="pl-8" value={med.name} onChange={(e) => updateMed(i, "name", e.target.value)} placeholder="Buscar medicamento..." />
                    </div>
                    {searchIndex === i && suggestions.length > 0 && (
                      <div className="absolute z-50 top-full left-0 right-0 bg-popover border rounded-md shadow-lg max-h-40 overflow-y-auto mt-1">
                        {suggestions.map((s) => (
                          <button key={s.id} className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors" onClick={() => selectMedSuggestion(s, i)}>
                            <span className="font-medium">{s.name}</span>
                            {s.category && <span className="text-muted-foreground ml-2 text-xs">({s.category})</span>}
                            {s.common_dosages?.length > 0 && <span className="text-muted-foreground ml-1 text-xs">• {s.common_dosages.join(", ")}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Dosagem *</Label>
                    <Input value={med.dosage} onChange={(e) => updateMed(i, "dosage", e.target.value)} placeholder="Ex: 50mg" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Via *</Label>
                    <Select value={med.route} onValueChange={(v) => updateMed(i, "route", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ROUTES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Frequency with quick suggestions */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Posologia *</Label>
                    <Input value={med.frequency} onChange={(e) => updateMed(i, "frequency", e.target.value)} placeholder="Ex: 1 comprimido 1x/dia" />
                    <div className="flex flex-wrap gap-1">
                      {FREQUENCY_SUGGESTIONS.map((s) => (
                        <Button key={s} type="button" variant="outline" size="sm" className="h-6 text-xs px-2" onClick={() => updateMed(i, "frequency", s)}>
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                  {/* Duration with quick suggestions */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Duração *</Label>
                    <Input value={med.duration} onChange={(e) => updateMed(i, "duration", e.target.value)} placeholder="Ex: 30 dias" />
                    <div className="flex flex-wrap gap-1">
                      {DURATION_SUGGESTIONS.map((s) => (
                        <Button key={s} type="button" variant="outline" size="sm" className="h-6 text-xs px-2" onClick={() => updateMed(i, "duration", s)}>
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Observações</Label>
                    <Input value={med.notes} onChange={(e) => updateMed(i, "notes", e.target.value)} placeholder="Ex: Tomar em jejum" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* General Notes with templates */}
        <div className="space-y-2">
          <Label className="font-semibold">📋 Orientações ao Paciente</Label>
          <Textarea value={generalNotes} onChange={(e) => setGeneralNotes(e.target.value)} placeholder="Orientações ao paciente..." rows={4} />
          <div className="flex flex-wrap gap-1.5">
            {ORIENTATION_TEMPLATES.map((t) => (
              <Button key={t.label} type="button" variant="secondary" size="sm" className="h-7 text-xs" onClick={() => appendOrientation(t.text)}>
                {t.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </ScrollArea>
  );
};

export default PrescriptionEditor;
