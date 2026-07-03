import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format, parseISO, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Building2,
  ArrowLeft,
  Users as UsersIcon,
  Power,
  Sparkles,
} from "lucide-react";

import {
  useAdminClinic,
  useCancelClinicSubscription,
  useReactivateClinicSubscription,
  useChangeClinicPlan,
} from "@/hooks/useAdminClinics";
import { useSubscriptionPlans } from "@/hooks/useBilling";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatCentsToBRL,
  formatCNPJ,
  SubscriptionStatusBadge,
} from "./adminFormatters";

const AdminClinicaDetalhe = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: clinic, isLoading } = useAdminClinic(id);
  const { data: plans } = useSubscriptionPlans();

  const cancelMutation = useCancelClinicSubscription();
  const reactivateMutation = useReactivateClinicSubscription();
  const changePlanMutation = useChangeClinicPlan();

  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [planChangeOpen, setPlanChangeOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!clinic) {
    return (
      <EmptyState
        icon={Building2}
        title="Clínica não encontrada"
        description="A clínica solicitada não existe ou foi removida."
        action={
          <Button variant="outline" onClick={() => navigate("/admin/clinicas")}>
            Voltar para a lista
          </Button>
        }
      />
    );
  }

  const sub = clinic.subscription;
  const trialEnd = sub?.trial_ends_at ? parseISO(sub.trial_ends_at) : null;
  const trialDaysLeft = trialEnd ? differenceInDays(trialEnd, new Date()) : null;

  const handleCancel = async () => {
    if (!sub) return;
    await cancelMutation.mutateAsync({ subscriptionId: sub.id });
    setConfirmCancelOpen(false);
  };

  const handleReactivate = async (asTrial: boolean) => {
    if (!sub) return;
    await reactivateMutation.mutateAsync({
      subscriptionId: sub.id,
      asTrial,
      trialDays: 30,
    });
  };

  const handleChangePlan = async () => {
    if (!sub || !selectedPlanId) return;
    await changePlanMutation.mutateAsync({
      subscriptionId: sub.id,
      planId: selectedPlanId,
    });
    setPlanChangeOpen(false);
    setSelectedPlanId("");
  };

  const isCanceled = sub?.status === "canceled";

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 gap-1"
        onClick={() => navigate("/admin/clinicas")}
      >
        <ArrowLeft className="h-4 w-4" />
        Clínicas
      </Button>

      <PageHeader
        title={clinic.name}
        subtitle={`${formatCNPJ(clinic.cnpj)}${clinic.city ? ` · ${clinic.city}/${clinic.state}` : ""}`}
        icon={<Building2 className="h-5 w-5" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SubscriptionStatusBadge status={sub?.status} />
            {sub && !isCanceled && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setPlanChangeOpen(true)}
              >
                Trocar plano
              </Button>
            )}
            {sub && !isCanceled && (
              <Button
                variant="destructive"
                size="sm"
                className="gap-1.5"
                onClick={() => setConfirmCancelOpen(true)}
              >
                <Power className="h-4 w-4" />
                Suspender acesso
              </Button>
            )}
            {sub && isCanceled && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => handleReactivate(true)}
                  disabled={reactivateMutation.isPending}
                >
                  <Sparkles className="h-4 w-4" />
                  Reativar com trial
                </Button>
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => handleReactivate(false)}
                  disabled={reactivateMutation.isPending}
                >
                  Reativar como ativa
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Assinatura */}
      <section className="card-premium p-5">
        <SectionHeader
          title="Assinatura"
          description="Plano, status e período de acesso"
          level={3}
          className="mb-4"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <InfoBlock
            label="Plano"
            value={sub?.plan?.name ?? "—"}
            sub={
              sub?.plan?.price_monthly != null
                ? `${formatCentsToBRL(sub.plan.price_monthly)}/mês`
                : undefined
            }
          />
          <InfoBlock
            label="Próximo vencimento"
            value={
              sub?.current_period_end
                ? format(parseISO(sub.current_period_end), "dd/MM/yyyy")
                : "—"
            }
          />
          <InfoBlock
            label="Trial até"
            value={
              trialEnd
                ? format(trialEnd, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                : "—"
            }
            sub={
              trialEnd && trialDaysLeft !== null
                ? trialDaysLeft >= 0
                  ? `${trialDaysLeft} ${trialDaysLeft === 1 ? "dia restante" : "dias restantes"}`
                  : "Expirado"
                : undefined
            }
          />
          <InfoBlock
            label="Suspensa em"
            value={
              sub?.canceled_at
                ? format(parseISO(sub.canceled_at), "dd/MM/yyyy")
                : "—"
            }
          />
        </div>
      </section>

      {/* Usuários */}
      <section className="card-premium p-5">
        <SectionHeader
          title="Usuários"
          description={`${clinic.users.length} usuário(s) com acesso à clínica`}
          level={3}
          action={<UsersIcon className="h-5 w-5 text-primary" />}
          className="mb-4"
        />
        {clinic.users.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum usuário registrado.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {clinic.users.map((u) => (
              <li key={u.user_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {u.full_name?.charAt(0)?.toUpperCase() ?? "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="heading-card truncate">{u.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                </div>
                {u.role && (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {u.role}
                  </span>
                )}
                <span className="text-[11px] text-muted-foreground">
                  {format(parseISO(u.created_at), "dd/MM/yyyy")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Cancel confirm */}
      <AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspender acesso?</AlertDialogTitle>
            <AlertDialogDescription>
              A clínica <strong>{clinic.name}</strong> ficará sem acesso ao
              sistema e os usuários verão a tela de conta inativa. Você pode
              reativar o acesso a qualquer momento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={cancelMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelMutation.isPending ? "Suspendendo..." : "Sim, suspender"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Plan change */}
      <AlertDialog open={planChangeOpen} onOpenChange={setPlanChangeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Alterar plano</AlertDialogTitle>
            <AlertDialogDescription>
              Selecione o novo plano para esta clínica.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
            <SelectTrigger>
              <SelectValue placeholder="Escolher plano" />
            </SelectTrigger>
            <SelectContent>
              {(plans || []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} — {formatCentsToBRL(p.price_monthly)}/mês
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleChangePlan}
              disabled={!selectedPlanId || changePlanMutation.isPending}
            >
              {changePlanMutation.isPending ? "Salvando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

interface InfoBlockProps {
  label: string;
  value: string;
  sub?: string;
  mono?: boolean;
}

const InfoBlock = ({ label, value, sub, mono }: InfoBlockProps) => (
  <div className="space-y-1">
    <p className="label-eyebrow">{label}</p>
    <p
      className={`text-sm font-medium text-foreground ${mono ? "font-mono text-xs tabular-nums" : ""}`}
    >
      {value}
    </p>
    {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
  </div>
);

export default AdminClinicaDetalhe;
