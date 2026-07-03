import { cn } from "@/lib/utils";
import type { StatusTone } from "./types";

const toneClasses: Record<StatusTone, string> = {
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
  warning:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  danger:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  info:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
  primary: "border-primary/20 bg-primary/10 text-primary",
  neutral: "border-border bg-muted text-muted-foreground",
};

const dotClasses: Record<StatusTone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  info: "bg-blue-500",
  primary: "bg-primary",
  neutral: "bg-muted-foreground/50",
};

/**
 * Registry status→tom+rótulo. Chave é o status normalizado (lowercase, trim).
 * Cobre os status conhecidos do app (billing, financeiro, atendimento, docs).
 * Estende à vontade — ou passe `tone`/`label` por prop para sobrescrever.
 */
const STATUS_REGISTRY: Record<string, { tone: StatusTone; label: string }> = {
  // billing / assinatura
  active: { tone: "success", label: "Ativo" },
  ativa: { tone: "success", label: "Ativa" },
  ativo: { tone: "success", label: "Ativo" },
  trialing: { tone: "info", label: "Trial" },
  past_due: { tone: "warning", label: "Pendente" },
  pending_payment: { tone: "warning", label: "Aguardando pagamento" },
  canceled: { tone: "danger", label: "Cancelada" },
  cancelada: { tone: "danger", label: "Cancelada" },
  cancelado: { tone: "danger", label: "Cancelado" },
  expired: { tone: "danger", label: "Expirada" },
  inativa: { tone: "neutral", label: "Inativa" },
  inativo: { tone: "neutral", label: "Inativo" },
  // financeiro
  recebido: { tone: "success", label: "Recebido" },
  pago: { tone: "success", label: "Pago" },
  "em atraso": { tone: "danger", label: "Em atraso" },
  atrasado: { tone: "danger", label: "Em atraso" },
  vencido: { tone: "danger", label: "Vencido" },
  "a vencer": { tone: "warning", label: "A vencer" },
  "vencem hoje": { tone: "warning", label: "Vencem hoje" },
  pendente: { tone: "warning", label: "Pendente" },
  "a receber": { tone: "info", label: "A receber" },
  "a pagar": { tone: "info", label: "A pagar" },
  "em aberto": { tone: "info", label: "Em aberto" },
  // atendimento / agenda
  agendado: { tone: "info", label: "Agendado" },
  confirmado: { tone: "success", label: "Confirmado" },
  "em andamento": { tone: "info", label: "Em andamento" },
  finalizado: { tone: "success", label: "Finalizado" },
  concluido: { tone: "success", label: "Concluído" },
  rascunho: { tone: "neutral", label: "Rascunho" },
  faltou: { tone: "danger", label: "Faltou" },
  // documentos
  assinado: { tone: "success", label: "Assinado" },
  "aguardando assinatura": { tone: "warning", label: "Aguardando assinatura" },
};

export interface StatusBadgeProps {
  /** Status bruto (resolvido pelo registry) ou rótulo livre quando `tone` é passado. */
  status?: string | null;
  /** Sobrescreve o tom resolvido. */
  tone?: StatusTone;
  /** Sobrescreve o rótulo exibido. */
  label?: string;
  /** Mostra um ponto colorido antes do texto (estilo resumo da Clínica Experts). */
  dot?: boolean;
  className?: string;
}

function resolve(status?: string | null): { tone: StatusTone; label: string } {
  if (!status) return { tone: "neutral", label: "—" };
  const key = status.trim().toLowerCase();
  return STATUS_REGISTRY[key] ?? { tone: "neutral", label: status };
}

/**
 * Badge de status sistemático. Resolve cor + rótulo a partir do status conhecido,
 * com override por `tone`/`label`. Usar em DataTable, resumos e cards.
 */
export function StatusBadge({ status, tone, label, dot, className }: StatusBadgeProps) {
  const resolved = resolve(status);
  const finalTone = tone ?? resolved.tone;
  const finalLabel = label ?? resolved.label;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClasses[finalTone],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dotClasses[finalTone])} /> : null}
      {finalLabel}
    </span>
  );
}

export default StatusBadge;
