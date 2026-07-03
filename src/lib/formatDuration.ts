export const formatDuration = (seconds: number | null | undefined): string => {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) {
    const mins = Math.round(s / 60);
    return `${mins}min`;
  }
  if (s < 86400) {
    const hours = Math.round(s / 3600);
    return `${hours}h`;
  }
  const days = Math.round(s / 86400);
  return `${days}d`;
};
