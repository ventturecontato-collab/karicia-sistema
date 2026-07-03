import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatCardVariant = "default" | "glass" | "accent";
type StatCardSize = "md" | "lg";

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  trend?: ReactNode;
  variant?: StatCardVariant;
  size?: StatCardSize;
  className?: string;
}

const variantClasses: Record<StatCardVariant, string> = {
  default:
    "rounded-xl border border-border/60 bg-card/80 shadow-[0_1px_2px_0_rgb(0_0_0/0.03)]",
  glass:
    "rounded-xl border border-border/50 bg-card/60 backdrop-blur-xl backdrop-saturate-150 shadow-[0_1px_2px_0_rgb(0_0_0/0.03),0_8px_24px_-12px_rgb(0_0_0/0.08)]",
  accent:
    "rounded-xl border border-amber-300/50 bg-gradient-to-br from-amber-50/80 via-card/80 to-card/80 backdrop-blur-md shadow-[0_1px_2px_0_rgb(0_0_0/0.03),0_8px_24px_-10px_rgb(251_191_36/0.25)]",
};

/**
 * Card de KPI/metrica com hierarquia tipografica refinada.
 * - `label` em label-eyebrow (uppercase 11px com tracking)
 * - `value` em stat-value-xl (Plus Jakarta 30px tabular-nums) ou stat-value-lg (20px)
 * - Variant `glass` para liquid surface, `accent` para destaque dourado
 */
export function StatCard({
  label,
  value,
  icon,
  trend,
  variant = "default",
  size = "lg",
  className,
}: StatCardProps) {
  const valueClass = size === "lg" ? "stat-value-xl" : "stat-value-lg";
  return (
    <div
      className={cn(
        "flex items-center gap-4 p-4 transition-all duration-200 hover:-translate-y-0.5",
        variantClasses[variant],
        className,
      )}
    >
      {icon ? (
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            variant === "accent"
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              : "bg-primary/10 text-primary",
          )}
        >
          {icon}
        </div>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="label-eyebrow truncate">{label}</p>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className={valueClass}>{value}</span>
          {trend ? <span className="text-xs font-medium text-muted-foreground">{trend}</span> : null}
        </div>
      </div>
    </div>
  );
}

export default StatCard;
