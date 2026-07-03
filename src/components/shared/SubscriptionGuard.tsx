import { useSubscription } from "@/hooks/useBilling";
import { useAuth } from "@/hooks/useAuth";
import { AlertTriangle, Lock, Sparkles } from "lucide-react";
import { format, parseISO, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";

/** Tela de bloqueio quando a clínica está inativa/suspensa. Sem checkout —
 *  o acesso é controlado manualmente pelo administrador da plataforma. */
const InactiveAccountScreen = () => (
  <div className="flex min-h-[70vh] items-center justify-center p-4">
    <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <Lock className="h-7 w-7 text-muted-foreground" />
      </div>
      <h1 className="font-display text-xl font-bold text-foreground">
        Conta inativa
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        O acesso desta clínica está suspenso. Entre em contato com o
        administrador da plataforma para reativar sua conta.
      </p>
    </div>
  </div>
);

const SubscriptionGuard = ({ children }: { children: React.ReactNode }) => {
  const { hasRole } = useAuth();
  const { data: subscription, isLoading } = useSubscription();

  // Platform admin bypass — não tem clinic_id, não precisa de subscription
  if (hasRole("platform_admin")) {
    return <>{children}</>;
  }

  // While loading, show nothing (prevents flash)
  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  // No subscription record (legacy user without subscription row — treat as active)
  if (!subscription) {
    return <>{children}</>;
  }

  const { status, trial_ends_at } = subscription;
  const now = new Date();

  // Trialing — libera enquanto trial_ends_at > now()
  if (status === "trialing") {
    const trialEnd = trial_ends_at ? parseISO(trial_ends_at) : null;
    if (trialEnd && trialEnd > now) {
      const daysLeft = Math.max(0, differenceInDays(trialEnd, now));
      const formatted = format(trialEnd, "dd 'de' MMMM", { locale: ptBR });
      return (
        <>
          <div className="mx-4 mb-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-foreground">
              Você está em <strong>período de teste</strong> até {formatted}
              {daysLeft > 0 && ` (${daysLeft} ${daysLeft === 1 ? "dia restante" : "dias restantes"})`}.
            </span>
          </div>
          {children}
        </>
      );
    }
    // Trial expirado — bloqueia
    return <InactiveAccountScreen />;
  }

  // Active — full access
  if (status === "active") {
    return <>{children}</>;
  }

  // Past due — banner de aviso, mas libera (grace period)
  if (status === "past_due") {
    return (
      <>
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-2.5 text-sm">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span className="text-amber-800 dark:text-amber-200">
            Sua conta está pendente. Entre em contato com o administrador da plataforma.
          </span>
        </div>
        {children}
      </>
    );
  }

  // Pending payment, canceled, expired — bloqueia
  return <InactiveAccountScreen />;
};

export default SubscriptionGuard;
