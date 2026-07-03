// =============================================
// TIPOS E CONSTANTES DO MODULO ESTETICO
// =============================================

export interface AestheticProduct {
  id: string;
  clinic_id: string;
  name: string;
  brand: string | null;
  type: ProductType;
  default_unit: string;
  default_dosage: number | null;
  lot_tracking: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FacialProtocolRecord {
  id: string;
  consultation_id: string | null;
  patient_id: string;
  clinic_id: string;
  professional_id: string | null;
  protocol_type: ProtocolType;
  total_units: number;
  total_ml: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FacialProtocolWithPoints extends FacialProtocol {
  facial_protocol_points: FacialProtocolPoint[];
}

export interface FacialProtocolPoint {
  id: string;
  protocol_id: string;
  x_position: number;
  y_position: number;
  face_view: FaceViewType;
  product_id: string | null;
  product_name: string;
  dosage: number;
  unit: string;
  depth: InjectionDepth | null;
  technique: InjectionTechnique | null;
  zone: string | null;
  notes: string | null;
  created_at: string;
}

export interface FacialProtocolHistoryEntry {
  id: string;
  protocol_id: string;
  action: string;
  point_data: Record<string, unknown> | null;
  performed_by: string | null;
  created_at: string;
}

export type ProductType = "toxina" | "preenchedor" | "bioestimulador" | "skinbooster" | "enzima" | "outro";
export type ProtocolType = "application" | "planning" | "followup";
export type FaceViewType = "front" | "left_profile" | "right_profile";
export type InjectionDepth = "intradermica" | "subdermica" | "supraperiostal" | "intramuscular";
export type InjectionTechnique = "bolus" | "retrolinear" | "leque" | "canula" | "microponto";

// ─── Constantes ──────────────────────────────────────

export const PRODUCT_TYPES: Record<ProductType, { label: string; color: string; unit: string }> = {
  toxina: { label: "Toxina Botulinica", color: "#3B82F6", unit: "U" },
  preenchedor: { label: "Preenchedor (AH)", color: "#EC4899", unit: "mL" },
  bioestimulador: { label: "Bioestimulador", color: "#10B981", unit: "mL" },
  skinbooster: { label: "Skinbooster", color: "#06B6D4", unit: "mL" },
  enzima: { label: "Enzima", color: "#F59E0B", unit: "mL" },
  outro: { label: "Outro", color: "#6B7280", unit: "mL" },
};

export const INJECTION_DEPTHS: Record<InjectionDepth, string> = {
  intradermica: "Intradermica",
  subdermica: "Subdermica",
  supraperiostal: "Supraperiostal",
  intramuscular: "Intramuscular",
};

export const INJECTION_TECHNIQUES: Record<InjectionTechnique, string> = {
  bolus: "Bolus",
  retrolinear: "Retrolinear",
  leque: "Leque",
  canula: "Canula",
  microponto: "Microponto",
};

export const PROTOCOL_TYPES: Record<ProtocolType, string> = {
  application: "Aplicacao",
  planning: "Planejamento",
  followup: "Retorno",
};

export const FACIAL_ZONES = [
  { value: "frontalis", label: "Testa (Frontalis)" },
  { value: "glabela", label: "Glabela" },
  { value: "periorbital", label: "Periorbital (Pes de Galinha)" },
  { value: "temporal", label: "Temporal" },
  { value: "nariz", label: "Nariz" },
  { value: "malar", label: "Malar / Zigomatico" },
  { value: "nasolabial", label: "Sulco Nasolabial" },
  { value: "labio_superior", label: "Labio Superior" },
  { value: "labio_inferior", label: "Labio Inferior" },
  { value: "comissura", label: "Comissura Labial" },
  { value: "mento", label: "Mento (Queixo)" },
  { value: "mandibula", label: "Mandibula / Jawline" },
  { value: "papada", label: "Papada / Submentoniano" },
  { value: "masseter", label: "Masseter" },
  { value: "pescoco", label: "Pescoco" },
] as const;

export const DEFAULT_PRODUCTS: Omit<AestheticProduct, "id" | "clinic_id" | "created_at" | "updated_at">[] = [
  { name: "Botox (Allergan)", brand: "Allergan", type: "toxina", default_unit: "U", default_dosage: 4, lot_tracking: true, is_active: true },
  { name: "Dysport (Galderma)", brand: "Galderma", type: "toxina", default_unit: "U", default_dosage: 10, lot_tracking: true, is_active: true },
  { name: "Xeomin (Merz)", brand: "Merz", type: "toxina", default_unit: "U", default_dosage: 4, lot_tracking: true, is_active: true },
  { name: "Juvederm Ultra (Allergan)", brand: "Allergan", type: "preenchedor", default_unit: "mL", default_dosage: 0.1, lot_tracking: true, is_active: true },
  { name: "Juvederm Voluma (Allergan)", brand: "Allergan", type: "preenchedor", default_unit: "mL", default_dosage: 0.1, lot_tracking: true, is_active: true },
  { name: "Restylane (Galderma)", brand: "Galderma", type: "preenchedor", default_unit: "mL", default_dosage: 0.1, lot_tracking: true, is_active: true },
  { name: "Radiesse (Merz)", brand: "Merz", type: "bioestimulador", default_unit: "mL", default_dosage: 0.3, lot_tracking: true, is_active: true },
  { name: "Sculptra (Galderma)", brand: "Galderma", type: "bioestimulador", default_unit: "mL", default_dosage: 0.5, lot_tracking: true, is_active: true },
  { name: "Profhilo (IBSA)", brand: "IBSA", type: "skinbooster", default_unit: "mL", default_dosage: 0.2, lot_tracking: true, is_active: true },
];
