export type ScoreTier = "hot" | "warm" | "mild" | "cold" | null;

export const getScoreTier = (score: number | null | undefined): ScoreTier => {
  if (score == null) return null;
  if (score >= 80) return "hot";
  if (score >= 60) return "warm";
  if (score >= 40) return "mild";
  return "cold";
};

export const getScoreLabel = (tier: ScoreTier): string => {
  switch (tier) {
    case "hot": return "Hot";
    case "warm": return "Warm";
    case "mild": return "Mild";
    case "cold": return "Cold";
    default: return "Sem score";
  }
};

export const getScoreBadgeClass = (tier: ScoreTier): string => {
  switch (tier) {
    case "hot": return "bg-amber-400 text-amber-950 ring-1 ring-amber-500";
    case "warm": return "bg-primary text-primary-foreground";
    case "mild": return "bg-slate-400 text-white";
    case "cold": return "bg-slate-300 text-slate-700";
    default: return "bg-muted text-muted-foreground";
  }
};

export const getScoreRingClass = (tier: ScoreTier): string => {
  switch (tier) {
    case "hot": return "ring-2 ring-amber-400 ring-offset-1 shadow-lg shadow-amber-200/60";
    case "warm": return "ring-1 ring-primary/40";
    case "mild": return "";
    case "cold": return "opacity-80";
    default: return "";
  }
};
