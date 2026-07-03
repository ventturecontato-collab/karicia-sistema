import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FilterChipData } from "./types";

export interface FilterBarProps {
  chips?: FilterChipData[];
  onAddFilter?: () => void;
  addLabel?: string;
  className?: string;
}

/**
 * Barra de filtros estilo Clínica Experts: chips ativos ("Período: 24/05 – 30/05"
 * com X) + ação "Adicionar filtro" (texto primário). Renderiza só se houver
 * chips ou onAddFilter.
 */
export function FilterBar({
  chips = [],
  onAddFilter,
  addLabel = "Adicionar filtro",
  className,
}: FilterBarProps) {
  if (chips.length === 0 && !onAddFilter) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-sm"
        >
          <span className="text-muted-foreground">{chip.label}:</span>
          <span className="font-medium text-foreground">{chip.value}</span>
          {chip.onRemove ? (
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remover filtro ${chip.label}`}
              className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </span>
      ))}
      {onAddFilter ? (
        <button
          type="button"
          onClick={onAddFilter}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
        >
          <Plus className="h-4 w-4" />
          {addLabel}
        </button>
      ) : null}
    </div>
  );
}

export default FilterBar;
