import { cn } from "@/lib/utils";
import type { PeriodOption, PeriodValue } from "./types";

/** Granularidade dos dashboards (Diária/Semanal/Mensal/Anual) — Clínica Experts. */
export const GRANULARITY_PERIODS: PeriodOption[] = [
  { value: "today", label: "Diária" },
  { value: "week", label: "Semanal" },
  { value: "month", label: "Mensal" },
  { value: "year", label: "Anual" },
];

/** Preset de range curto (Hoje/Semana/Mês/Trimestre/Ano) — usado no executivo. */
export const RANGE_PERIODS: PeriodOption[] = [
  { value: "today", label: "Hoje" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "quarter", label: "Trimestre" },
  { value: "year", label: "Ano" },
];

export interface PeriodFilterProps<T extends string = PeriodValue> {
  value: T;
  onChange: (value: T) => void;
  /** Opções do controle. Default: granularidade D/S/M/A. */
  options?: PeriodOption<T>[];
  className?: string;
}

/**
 * Controle segmentado de período. Unifica o PeriodSelector (executivo) e o
 * PeriodToggle (Welcome/AdminOverview) que existiam soltos. Visual = pílula
 * segmentada com o ativo em card + sombra (tokens do sistema).
 */
export function PeriodFilter<T extends string = PeriodValue>({
  value,
  onChange,
  options,
  className,
}: PeriodFilterProps<T>) {
  const opts = (options ?? (GRANULARITY_PERIODS as unknown as PeriodOption<T>[]));
  return (
    <div
      role="tablist"
      aria-label="Período"
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1",
        className,
      )}
    >
      {opts.map((p) => {
        const active = value === p.value;
        return (
          <button
            key={p.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(p.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

export default PeriodFilter;
