import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Save, History, FileText } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PatientRow } from "@/hooks/usePatients";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { formatDate } from "@/utils/formatters";

const DEFAULT_SECTIONS = {
  // Anamnese Geral
  queixa_principal: "",
  hda: "",
  antecedentes_pessoais: "",
  antecedentes_familiares: "",
  medicamentos_em_uso: "",
  alergias: "",
  habitos_de_vida: "",
  // Anamnese Odontológica
  historico_odontologico: "",
  higiene_bucal: "",
  bruxismo_apertamento: "",
  sensibilidade_dentaria: "",
  sangramento_gengival: "",
  medo_ansiedade_dental: "",
  habitos_parafuncionais: "",
  dieta_acucar: "",
  tabagismo_etilismo: "",
  historico_ortodontico: "",
  atm_dor_orofacial: "",
};

type Sections = typeof DEFAULT_SECTIONS;

const GENERAL_KEYS: (keyof Sections)[] = [
  "queixa_principal", "hda", "antecedentes_pessoais", "antecedentes_familiares",
  "medicamentos_em_uso", "alergias", "habitos_de_vida",
];

const DENTAL_KEYS: (keyof Sections)[] = [
  "historico_odontologico", "higiene_bucal", "bruxismo_apertamento", "sensibilidade_dentaria",
  "sangramento_gengival", "medo_ansiedade_dental", "habitos_parafuncionais",
  "dieta_acucar", "tabagismo_etilismo", "historico_ortodontico", "atm_dor_orofacial",
];

const SECTION_LABELS: Record<keyof Sections, string> = {
  queixa_principal: "Queixa Principal",
  hda: "História da Doença Atual (HDA)",
  antecedentes_pessoais: "Antecedentes Pessoais",
  antecedentes_familiares: "Antecedentes Familiares",
  medicamentos_em_uso: "Medicamentos em Uso",
  alergias: "Alergias e Reações Adversas",
  habitos_de_vida: "Hábitos de Vida",
  historico_odontologico: "Histórico Odontológico",
  higiene_bucal: "Higiene Bucal",
  bruxismo_apertamento: "Bruxismo / Apertamento",
  sensibilidade_dentaria: "Sensibilidade Dentária",
  sangramento_gengival: "Sangramento Gengival",
  medo_ansiedade_dental: "Medo / Ansiedade Dental",
  habitos_parafuncionais: "Hábitos Parafuncionais",
  dieta_acucar: "Dieta e Consumo de Açúcar",
  tabagismo_etilismo: "Tabagismo / Etilismo",
  historico_ortodontico: "Histórico Ortodôntico",
  atm_dor_orofacial: "ATM / Dor Orofacial",
};

const AnamneseTab = ({ patient }: { patient: PatientRow }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [sections, setSections] = useState<Sections>(DEFAULT_SECTIONS);
  const [historyOpen, setHistoryOpen] = useState(false);

  const { data: anamnesis } = useQuery({
    queryKey: ["anamnesis", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("anamnesis").select("*").eq("patient_id", patient.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: history = [] } = useQuery({
    queryKey: ["anamnesis_history", anamnesis?.id],
    queryFn: async () => {
      if (!anamnesis?.id) return [];
      const { data, error } = await supabase.from("anamnesis_history").select("*").eq("anamnesis_id", anamnesis.id).order("edited_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!anamnesis?.id,
  });

  useEffect(() => {
    if (anamnesis?.content) {
      const content = anamnesis.content as Record<string, string>;
      setSections({ ...DEFAULT_SECTIONS, ...content });
    }
  }, [anamnesis]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patient.clinic_id || !user) return;
      if (anamnesis) {
        // Save history before updating
        await supabase.from("anamnesis_history").insert({
          anamnesis_id: anamnesis.id,
          content: anamnesis.content,
          edited_by: user.id,
        });
        await supabase.from("anamnesis").update({
          content: sections,
          updated_by: user.id,
          version: (anamnesis.version || 1) + 1,
        }).eq("id", anamnesis.id);
      } else {
        await supabase.from("anamnesis").insert({
          patient_id: patient.id,
          clinic_id: patient.clinic_id,
          content: sections,
          updated_by: user.id,
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["anamnesis", patient.id] });
      qc.invalidateQueries({ queryKey: ["anamnesis_history"] });
      toast.success("Anamnese salva!");
    },
    onError: () => toast.error("Erro ao salvar anamnese"),
  });

  // Auto-save every 30s
  useEffect(() => {
    const interval = setInterval(() => {
      if (anamnesis || Object.values(sections).some((v) => v.trim())) {
        saveMutation.mutate();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [sections, anamnesis]);

  const updateSection = useCallback((key: keyof Sections, value: string) => {
    setSections((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <div className="space-y-4 pt-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-display font-semibold">Anamnese</h3>
          {anamnesis && <Badge variant="secondary" className="text-xs">v{anamnesis.version}</Badge>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)} className="gap-1.5">
            <History className="h-3.5 w-3.5" /> Histórico
          </Button>
          <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="gap-1.5">
            <Save className="h-3.5 w-3.5" /> Salvar
          </Button>
        </div>
      </div>

      {anamnesis && (
        <p className="text-xs text-muted-foreground">Última atualização: {formatDate(anamnesis.updated_at)}</p>
      )}

      <div className="space-y-6">
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Anamnese Geral</h4>
          {GENERAL_KEYS.map((key) => (
            <Card key={key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">{SECTION_LABELS[key]}</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={sections[key]}
                  onChange={(e) => updateSection(key, e.target.value)}
                  placeholder={`Descreva ${SECTION_LABELS[key].toLowerCase()}...`}
                  className="min-h-[80px] resize-y"
                />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Anamnese Odontológica</h4>
          {DENTAL_KEYS.map((key) => (
            <Card key={key}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">{SECTION_LABELS[key]}</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={sections[key]}
                  onChange={(e) => updateSection(key, e.target.value)}
                  placeholder={`Descreva ${SECTION_LABELS[key].toLowerCase()}...`}
                  className="min-h-[80px] resize-y"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* History Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-display">Histórico de Versões</DialogTitle></DialogHeader>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhum histórico disponível.</p>
          ) : (
            <div className="space-y-4">
              {history.map((h: any) => (
                <Card key={h.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" />
                      {formatDate(h.edited_at)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm">
                    {Object.entries(h.content as Record<string, string>).filter(([, v]) => v?.trim()).map(([k, v]) => (
                      <div key={k} className="mb-2">
                        <p className="font-semibold text-xs text-muted-foreground">{SECTION_LABELS[k as keyof Sections] || k}</p>
                        <p className="whitespace-pre-wrap">{v}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AnamneseTab;
