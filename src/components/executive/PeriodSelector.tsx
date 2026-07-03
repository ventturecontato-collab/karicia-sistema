import { PeriodFilter, RANGE_PERIODS } from "@/components/shared/PeriodFilter";

export type ExecutivePeriod = "today" | "week" | "month" | "quarter" | "year";

interface PeriodSelectorProps {
  value: ExecutivePeriod;
  onChange: (period: ExecutivePeriod) => void;
  className?: string;
}

/**
 * Wrapper de compatibilidade — agora delega ao PeriodFilter compartilhado
 * (Fase 0). Mantido para não quebrar as telas executivas que já o importam.
 * Novos módulos devem usar diretamente `@/components/shared/PeriodFilter`.
 */
export function PeriodSelector({ value, onChange, className }: PeriodSelectorProps) {
  return (
    <PeriodFilter<ExecutivePeriod>
      value={value}
      onChange={onChange}
      options={RANGE_PERIODS as { value: ExecutivePeriod; label: string }[]}
      className={className}
    />
  );
}

export default PeriodSelector;
