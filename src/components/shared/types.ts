import type { ComponentType, ReactNode } from "react";

/**
 * Contrato de tipos compartilhado da Fase 0 (fundação de UI).
 * Os módulos (Agenda, Financeiro, Vendas, ...) importam DAQUI para não divergir.
 */

/** Tom semântico de status — mapeado para cores em StatusBadge. */
export type StatusTone =
  | "success" // recebido, pago, ativo, assinado, finalizado
  | "warning" // a vencer, pendente, aguardando, trial
  | "danger" // em atraso, cancelado, vencido, falhou
  | "info" // em andamento, agendado, em aberto
  | "primary" // destaque neutro de marca
  | "neutral"; // rascunho, inativo, sem status

/** Períodos de granularidade dos dashboards (Diária/Semanal/Mensal/Anual). */
export type PeriodValue = "today" | "week" | "month" | "quarter" | "year";

export interface PeriodOption<T extends string = PeriodValue> {
  value: T;
  label: string;
}

export interface DateRange {
  from: Date;
  to: Date;
}

/** Chip de filtro ativo na FilterBar (ex.: "Período: 24/05 – 30/05"). */
export interface FilterChipData {
  id: string;
  label: string;
  value: string;
  onRemove?: () => void;
}

/** Ação rápida do FAB (botão "+" com leque). */
export interface FabAction {
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
}

/** Coluna de DataTable. `render` recebe a linha e devolve o conteúdo da célula. */
export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  render: (row: T) => ReactNode;
}

/** Ação no menu de contexto (⋮) por linha. */
export interface RowAction<T> {
  label: string;
  icon?: ComponentType<{ className?: string }>;
  onClick: (row: T) => void;
  destructive?: boolean;
  hidden?: (row: T) => boolean;
}
