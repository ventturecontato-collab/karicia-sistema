import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
  /**
   * - `dashed` (default): caixa com borda tracejada (uso standalone).
   * - `plain`: sem borda, ícone em círculo pastel (uso dentro de cards/DataTable,
   *   estilo Clínica Experts "Hmm, está vazio por aqui!").
   */
  variant?: "dashed" | "plain";
  className?: string;
}

/**
 * Estado vazio padronizado. Substitui os markups ad-hoc com border-dashed
 * espalhados pelo projeto. Usar em tabelas/grids quando não há dados.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  variant = "dashed",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center",
        variant === "dashed"
          ? "rounded-xl border border-dashed border-border bg-muted/20"
          : "",
        className,
      )}
    >
      {Icon ? (
        variant === "plain" ? (
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Icon className="h-7 w-7 text-primary" />
          </div>
        ) : (
          <Icon className="mb-4 h-10 w-10 text-muted-foreground/50" />
        )
      ) : null}
      <h3 className="heading-card">{title}</h3>
      {description ? (
        <p className="body-muted mt-1.5 max-w-sm">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
