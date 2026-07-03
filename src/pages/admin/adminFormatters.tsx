import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SubscriptionStatus } from "@/hooks/useBilling";

export const formatCentsToBRL = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

export const formatCentsToBRLPrecise = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

export const formatCNPJ = (cnpj: string | null | undefined) => {
  if (!cnpj) return "—";
  const digits = cnpj.replace(/\D/g, "");
  if (digits.length !== 14) return cnpj;
  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5",
  );
};

interface SubStatusBadgeProps {
  status: SubscriptionStatus | null | undefined;
  className?: string;
}

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: "Ativa",
  trialing: "Em trial",
  past_due: "Atrasada",
  pending_payment: "Aguard. pagamento",
  canceled: "Cancelada",
  expired: "Expirada",
};

const STATUS_CLASSES: Record<SubscriptionStatus, string> = {
  active:
    "bg-pastel-mint text-pastel-mint-foreground border-pastel-mint-foreground/10",
  trialing:
    "bg-pastel-lavender text-pastel-lavender-foreground border-pastel-lavender-foreground/10",
  past_due:
    "bg-pastel-peach text-pastel-peach-foreground border-pastel-peach-foreground/10",
  pending_payment:
    "bg-destructive/10 text-destructive border-destructive/20",
  canceled: "bg-muted text-muted-foreground border-border",
  expired: "bg-muted text-muted-foreground border-border",
};

export const SubscriptionStatusBadge = ({
  status,
  className,
}: SubStatusBadgeProps) => {
  if (!status) {
    return (
      <Badge variant="outline" className={cn("text-[10px]", className)}>
        Sem assinatura
      </Badge>
    );
  }
  return (
    <Badge
      className={cn(
        "border text-[10px] font-semibold uppercase tracking-wide",
        STATUS_CLASSES[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </Badge>
  );
};

const PAYMENT_STATUS_CLASSES: Record<string, string> = {
  RECEIVED:
    "bg-pastel-mint text-pastel-mint-foreground border-pastel-mint-foreground/10",
  CONFIRMED:
    "bg-pastel-mint text-pastel-mint-foreground border-pastel-mint-foreground/10",
  RECEIVED_IN_CASH:
    "bg-pastel-mint text-pastel-mint-foreground border-pastel-mint-foreground/10",
  PENDING:
    "bg-pastel-peach text-pastel-peach-foreground border-pastel-peach-foreground/10",
  OVERDUE:
    "bg-destructive/10 text-destructive border-destructive/20",
  REFUNDED: "bg-muted text-muted-foreground border-border",
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  RECEIVED: "Recebido",
  CONFIRMED: "Confirmado",
  RECEIVED_IN_CASH: "Recebido (cash)",
  PENDING: "Pendente",
  OVERDUE: "Atrasado",
  REFUNDED: "Estornado",
};

export const PaymentStatusBadge = ({ status }: { status: string }) => {
  const cls =
    PAYMENT_STATUS_CLASSES[status] ?? "bg-muted text-muted-foreground border-border";
  const label = PAYMENT_STATUS_LABEL[status] ?? status;
  return (
    <Badge
      className={cn(
        "border text-[10px] font-semibold uppercase tracking-wide",
        cls,
      )}
    >
      {label}
    </Badge>
  );
};
