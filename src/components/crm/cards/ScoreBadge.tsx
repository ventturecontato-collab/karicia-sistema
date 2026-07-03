import { cn } from "@/lib/utils";
import { getScoreTier, getScoreBadgeClass, type ScoreTier } from "@/lib/leadScore";

interface Props {
  score: number | null | undefined;
  size?: "sm" | "md";
  className?: string;
}

const ScoreBadge = ({ score, size = "sm", className }: Props) => {
  const tier: ScoreTier = getScoreTier(score);
  if (tier == null) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-bold tabular-nums",
        size === "sm" ? "h-[18px] min-w-[18px] px-1 text-[10px]" : "h-6 min-w-6 px-1.5 text-xs",
        getScoreBadgeClass(tier),
        tier === "hot" && "animate-pulse",
        className,
      )}
      aria-label={`Lead score ${score}`}
    >
      {score}
    </span>
  );
};

export default ScoreBadge;
