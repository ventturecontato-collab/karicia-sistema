export const TOOTH_WIDTH = 48;
export const TOOTH_HEIGHT = 56;
export const FACE_STROKE = "#CBD5E1";
export const SELECTED_STROKE = "#2563EB";
export const SELECTED_STROKE_WIDTH = 2.5;
export const DEFAULT_FACE_FILL = "#FFFFFF";

const cx = TOOTH_WIDTH / 2;
const cy = TOOTH_HEIGHT / 2;
const inset = 12;

export const FACE_PATHS: Record<string, string> = {
  vestibular: `M 0,0 L ${TOOTH_WIDTH},0 L ${cx + inset},${cy - inset} L ${cx - inset},${cy - inset} Z`,
  lingual: `M 0,${TOOTH_HEIGHT} L ${TOOTH_WIDTH},${TOOTH_HEIGHT} L ${cx + inset},${cy + inset} L ${cx - inset},${cy + inset} Z`,
  mesial: `M 0,0 L ${cx - inset},${cy - inset} L ${cx - inset},${cy + inset} L 0,${TOOTH_HEIGHT} Z`,
  distal: `M ${TOOTH_WIDTH},0 L ${TOOTH_WIDTH},${TOOTH_HEIGHT} L ${cx + inset},${cy + inset} L ${cx + inset},${cy - inset} Z`,
  oclusal: `M ${cx - inset},${cy - inset} L ${cx + inset},${cy - inset} L ${cx + inset},${cy + inset} L ${cx - inset},${cy + inset} Z`,
};

export const CONDITION_COLORS: Record<string, string> = {
  higido: "#FFFFFF", carie: "#EF4444", restauracao_resina: "#3B82F6", restauracao_amalgama: "#6B7280",
  restauracao_provisoria: "#F59E0B", canal: "#8B5CF6", coroa: "#10B981", implante: "#06B6D4",
  ausente: "#D1D5DB", extracao_indicada: "#DC2626", fratura: "#F97316", selante: "#A3E635",
  lesao_endodontica: "#7C3AED", protese_removivel: "#14B8A6", protese_total: "#0D9488",
  ponte: "#059669", faceta: "#EC4899", nucleo: "#8B5CF6", provisorio: "#FBBF24",
  diastema: "#9CA3AF", giroversao: "#9CA3AF", mobilidade: "#EF4444", retido: "#6366F1", supranumerario: "#A855F7",
};

export const CONDITION_SYMBOLS: Record<string, string> = {
  ausente: "X", extracao_indicada: "EI", fratura: "FR", diastema: "DI",
  giroversao: "GV", mobilidade: "M", retido: "RI", supranumerario: "SN",
};

export const FULL_TOOTH_CONDITIONS = [
  "ausente", "extracao_indicada", "implante", "coroa", "protese_removivel",
  "protese_total", "ponte", "canal", "nucleo", "retido", "supranumerario",
];
