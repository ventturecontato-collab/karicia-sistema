// =============================================
// TIPOS E CONSTANTES DO MÓDULO DENTAL
// =============================================

export interface Odontogram {
  id: string;
  patient_id: string;
  clinic_id: string;
  type: "adult" | "deciduous";
  notes: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ToothCondition {
  id: string;
  odontogram_id: string;
  tooth_number: string;
  face: ToothFace | "full";
  condition: string;
  material: string | null;
  color: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OdontogramWithConditions extends Odontogram {
  tooth_conditions: ToothCondition[];
}

export interface OdontogramHistoryEntry {
  id: string;
  odontogram_id: string;
  action: string;
  tooth_number: string | null;
  face: string | null;
  old_condition: string | null;
  new_condition: string | null;
  old_material: string | null;
  new_material: string | null;
  performed_by: string | null;
  created_at: string;
}

export interface TreatmentPlan {
  id: string;
  patient_id: string;
  clinic_id: string;
  professional_id: string | null;
  odontogram_id: string | null;
  name: string;
  description: string | null;
  status: TreatmentPlanStatus;
  total_value: number;
  discount_percent: number;
  discount_value: number;
  final_value: number;
  approved_at: string | null;
  approved_by_patient: boolean;
  started_at: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TreatmentPlanProcedure {
  id: string;
  plan_id: string;
  procedure_id: string | null;
  procedure_name: string;
  tooth_number: string | null;
  tooth_face: string | null;
  phase: number;
  priority: ProcedurePriority;
  status: "pendente" | "em_andamento" | "concluido" | "cancelado";
  value: number;
  notes: string | null;
  started_at: string | null;
  completed_at: string | null;
  completed_by: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TreatmentPlanWithProcedures extends TreatmentPlan {
  treatment_plan_procedures: TreatmentPlanProcedure[];
}

export interface DentalProcedureCatalog {
  id: string;
  clinic_id: string;
  name: string;
  code: string | null;
  category: string;
  subcategory: string | null;
  description: string | null;
  default_price: number;
  duration_minutes: number;
  tooth_required: boolean;
  face_required: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientRecall {
  id: string;
  patient_id: string;
  clinic_id: string;
  professional_id: string | null;
  recall_type: string;
  description: string | null;
  due_date: string;
  interval_months: number;
  status: "pendente" | "agendado" | "realizado" | "cancelado" | "atrasado";
  appointment_id: string | null;
  notes: string | null;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ToothFace = "vestibular" | "lingual" | "mesial" | "distal" | "oclusal" | "incisal";
export type TreatmentPlanStatus = "rascunho" | "proposto" | "aprovado" | "em_andamento" | "concluido" | "cancelado";
export type ProcedurePriority = "urgente" | "alta" | "normal" | "baixa";

export const TOOTH_CONDITIONS: Record<string, { label: string; color: string; symbol?: string }> = {
  higido: { label: "Hígido", color: "#FFFFFF" },
  carie: { label: "Cárie", color: "#EF4444" },
  restauracao_resina: { label: "Restauração Resina", color: "#3B82F6" },
  restauracao_amalgama: { label: "Restauração Amálgama", color: "#6B7280" },
  restauracao_provisoria: { label: "Restauração Provisória", color: "#F59E0B" },
  canal: { label: "Tratamento de Canal", color: "#8B5CF6" },
  coroa: { label: "Coroa/Prótese Fixa", color: "#10B981" },
  implante: { label: "Implante", color: "#06B6D4" },
  ausente: { label: "Ausente", color: "#D1D5DB", symbol: "X" },
  extracao_indicada: { label: "Extração Indicada", color: "#DC2626", symbol: "EI" },
  fratura: { label: "Fratura", color: "#F97316", symbol: "FR" },
  selante: { label: "Selante", color: "#A3E635" },
  lesao_endodontica: { label: "Lesão Endodôntica", color: "#7C3AED" },
  protese_removivel: { label: "Prótese Removível", color: "#14B8A6" },
  protese_total: { label: "Prótese Total", color: "#0D9488" },
  ponte: { label: "Ponte Fixa", color: "#059669" },
  faceta: { label: "Faceta", color: "#EC4899" },
  nucleo: { label: "Núcleo/Pino", color: "#8B5CF6" },
  provisorio: { label: "Provisório", color: "#FBBF24" },
  diastema: { label: "Diastema", color: "#9CA3AF", symbol: "DI" },
  giroversao: { label: "Giroversão", color: "#9CA3AF", symbol: "GV" },
  mobilidade: { label: "Mobilidade", color: "#EF4444", symbol: "M" },
  retido: { label: "Retido/Incluso", color: "#6366F1", symbol: "RI" },
  supranumerario: { label: "Supranumerário", color: "#A855F7", symbol: "SN" },
};

export const TOOTH_MATERIALS = [
  "Resina Composta", "Amálgama", "Ionômero de Vidro", "Cerâmica",
  "Metalocerâmica", "Zircônia", "E-max", "Ouro", "Provisório (Acrílico)",
] as const;

export const TOOTH_FACES: ToothFace[] = ["vestibular", "lingual", "mesial", "distal", "oclusal"];

export const FACE_LABELS: Record<string, string> = {
  vestibular: "V (Vestibular)", lingual: "L/P (Lingual/Palatina)",
  mesial: "M (Mesial)", distal: "D (Distal)",
  oclusal: "O (Oclusal)", incisal: "I (Incisal)", full: "Dente inteiro",
};

export const FDI_ADULT_TEETH = {
  upper_right: ["18", "17", "16", "15", "14", "13", "12", "11"],
  upper_left: ["21", "22", "23", "24", "25", "26", "27", "28"],
  lower_left: ["31", "32", "33", "34", "35", "36", "37", "38"],
  lower_right: ["48", "47", "46", "45", "44", "43", "42", "41"],
};

export const FDI_DECIDUOUS_TEETH = {
  upper_right: ["55", "54", "53", "52", "51"],
  upper_left: ["61", "62", "63", "64", "65"],
  lower_left: ["71", "72", "73", "74", "75"],
  lower_right: ["85", "84", "83", "82", "81"],
};

export const TOOTH_NAMES: Record<string, string> = {
  "18": "3º Molar Sup. Dir.", "17": "2º Molar Sup. Dir.", "16": "1º Molar Sup. Dir.",
  "15": "2º Pré-Molar Sup. Dir.", "14": "1º Pré-Molar Sup. Dir.",
  "13": "Canino Sup. Dir.", "12": "Incisivo Lateral Sup. Dir.", "11": "Incisivo Central Sup. Dir.",
  "21": "Incisivo Central Sup. Esq.", "22": "Incisivo Lateral Sup. Esq.", "23": "Canino Sup. Esq.",
  "24": "1º Pré-Molar Sup. Esq.", "25": "2º Pré-Molar Sup. Esq.",
  "26": "1º Molar Sup. Esq.", "27": "2º Molar Sup. Esq.", "28": "3º Molar Sup. Esq.",
  "31": "Incisivo Central Inf. Esq.", "32": "Incisivo Lateral Inf. Esq.", "33": "Canino Inf. Esq.",
  "34": "1º Pré-Molar Inf. Esq.", "35": "2º Pré-Molar Inf. Esq.",
  "36": "1º Molar Inf. Esq.", "37": "2º Molar Inf. Esq.", "38": "3º Molar Inf. Esq.",
  "41": "Incisivo Central Inf. Dir.", "42": "Incisivo Lateral Inf. Dir.", "43": "Canino Inf. Dir.",
  "44": "1º Pré-Molar Inf. Dir.", "45": "2º Pré-Molar Inf. Dir.",
  "46": "1º Molar Inf. Dir.", "47": "2º Molar Inf. Dir.", "48": "3º Molar Inf. Dir.",
  "55": "2º Molar Dec. Sup. Dir.", "54": "1º Molar Dec. Sup. Dir.",
  "53": "Canino Dec. Sup. Dir.", "52": "Incisivo Lateral Dec. Sup. Dir.", "51": "Incisivo Central Dec. Sup. Dir.",
  "61": "Incisivo Central Dec. Sup. Esq.", "62": "Incisivo Lateral Dec. Sup. Esq.",
  "63": "Canino Dec. Sup. Esq.", "64": "1º Molar Dec. Sup. Esq.", "65": "2º Molar Dec. Sup. Esq.",
  "71": "Incisivo Central Dec. Inf. Esq.", "72": "Incisivo Lateral Dec. Inf. Esq.",
  "73": "Canino Dec. Inf. Esq.", "74": "1º Molar Dec. Inf. Esq.", "75": "2º Molar Dec. Inf. Esq.",
  "81": "Incisivo Central Dec. Inf. Dir.", "82": "Incisivo Lateral Dec. Inf. Dir.",
  "83": "Canino Dec. Inf. Dir.", "84": "1º Molar Dec. Inf. Dir.", "85": "2º Molar Dec. Inf. Dir.",
};

export const DENTAL_PROCEDURE_CATEGORIES = [
  "Diagnóstico", "Prevenção", "Dentística", "Endodontia", "Periodontia",
  "Cirurgia", "Prótese", "Implantodontia", "Ortodontia", "Estética", "Urgência",
] as const;

export const RECALL_TYPES = [
  { value: "limpeza_semestral", label: "Limpeza Semestral", interval: 6 },
  { value: "manutencao_ortodontica", label: "Manutenção Ortodôntica", interval: 1 },
  { value: "controle_periodontal", label: "Controle Periodontal", interval: 3 },
  { value: "revisao_protese", label: "Revisão de Prótese", interval: 6 },
  { value: "controle_implante_3m", label: "Controle de Implante (3 meses)", interval: 3 },
  { value: "controle_implante_6m", label: "Controle de Implante (6 meses)", interval: 6 },
  { value: "controle_implante_12m", label: "Controle de Implante (12 meses)", interval: 12 },
  { value: "fluor_infantil", label: "Aplicação de Flúor Infantil", interval: 6 },
  { value: "controle_carie", label: "Controle de Cárie", interval: 3 },
  { value: "retorno_cirurgico", label: "Retorno Pós-Cirúrgico", interval: 0 },
  { value: "outro", label: "Outro", interval: 6 },
] as const;

export const TREATMENT_PLAN_STATUSES: Record<TreatmentPlanStatus, { label: string; color: string }> = {
  rascunho: { label: "Rascunho", color: "secondary" },
  proposto: { label: "Proposto", color: "default" },
  aprovado: { label: "Aprovado", color: "default" },
  em_andamento: { label: "Em Andamento", color: "default" },
  concluido: { label: "Concluído", color: "default" },
  cancelado: { label: "Cancelado", color: "destructive" },
};

export const PROCEDURE_PRIORITIES: Record<ProcedurePriority, { label: string; color: string }> = {
  urgente: { label: "Urgente", color: "destructive" },
  alta: { label: "Alta", color: "default" },
  normal: { label: "Normal", color: "secondary" },
  baixa: { label: "Baixa", color: "outline" },
};

export const APPOINTMENT_TYPES = [
  // Avaliação
  "Avaliação", "Retorno",
  // Odontológicos
  "Restauração", "Tratamento de Canal", "Extração",
  "Limpeza / Profilaxia", "Ortodontia", "Implante", "Clareamento",
  "Prótese", "Periodontia", "Cirurgia Oral",
  // Estéticos
  "Botox", "Full Face", "Preenchimento Labial", "Bioestimulador de Colágeno",
  "Harmonização Facial", "Lipo de Papada", "Fios de PDO", "Peeling",
  "Microagulhamento", "Skinbooster",
  // Geral
  "Urgência", "Manutenção", "Outro",
] as const;

export const DENTAL_APPOINTMENT_TYPES = APPOINTMENT_TYPES;
