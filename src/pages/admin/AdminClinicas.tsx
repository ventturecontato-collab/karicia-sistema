import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Building2, Search, ChevronRight, Plus, Users as UsersIcon } from "lucide-react";

import { useAdminClinics } from "@/hooks/useAdminClinics";
import { useSubscriptionPlans } from "@/hooks/useBilling";
import { PageHeader } from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatCNPJ,
  formatCentsToBRL,
  SubscriptionStatusBadge,
} from "./adminFormatters";
import type { SubscriptionStatus } from "@/hooks/useBilling";

const STATUS_OPTIONS: { value: SubscriptionStatus | "all"; label: string }[] = [
  { value: "all", label: "Todos os status" },
  { value: "active", label: "Ativas" },
  { value: "trialing", label: "Em trial" },
  { value: "past_due", label: "Atrasadas" },
  { value: "pending_payment", label: "Aguardando pagamento" },
  { value: "canceled", label: "Canceladas" },
];

const PAGE_SIZE = 20;

const AdminClinicas = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | "all">("all");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [page, setPage] = useState(0);

  const { data: plans } = useSubscriptionPlans();

  const { data, isLoading } = useAdminClinics({
    search: search.trim() || undefined,
    subscriptionStatus: statusFilter === "all" ? undefined : statusFilter,
    planSlug: planFilter === "all" ? undefined : planFilter,
    page,
    pageSize: PAGE_SIZE,
  });

  const clinics = data?.data ?? [];
  const total = data?.count ?? 0;
  const hasNext = (page + 1) * PAGE_SIZE < total;

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <PageHeader
        title="Clínicas"
        subtitle={`${total} ${total === 1 ? "clínica cadastrada" : "clínicas cadastradas"} na plataforma`}
        icon={<Building2 className="h-5 w-5" />}
        action={
          <Button
            className="gap-1.5"
            onClick={() => navigate("/admin/clinicas/nova")}
          >
            <Plus className="h-4 w-4" />
            Nova clínica
          </Button>
        }
      />

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar por nome ou CNPJ..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v as SubscriptionStatus | "all");
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={planFilter}
          onValueChange={(v) => {
            setPlanFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Todos os planos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os planos</SelectItem>
            {(plans || []).map((p) => (
              <SelectItem key={p.slug} value={p.slug}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      <div className="card-premium overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : clinics.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Building2}
              title="Nenhuma clínica encontrada"
              description="Ajuste os filtros ou crie uma nova clínica."
            />
          </div>
        ) : (
          <>
            <div className="hidden border-b border-border/60 bg-muted/30 px-5 py-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[2fr_1.2fr_1fr_1fr_0.6fr_auto]">
              <span>Clínica</span>
              <span>CNPJ</span>
              <span>Plano</span>
              <span>Status</span>
              <span className="text-right">Usuários</span>
              <span />
            </div>
            <ul className="divide-y divide-border/60">
              {clinics.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/admin/clinicas/${c.id}`}
                    className="group grid grid-cols-1 gap-2 px-5 py-3 transition-colors hover:bg-muted/40 sm:grid-cols-[2fr_1.2fr_1fr_1fr_0.6fr_auto] sm:items-center sm:gap-3"
                  >
                    <div className="min-w-0">
                      <p className="heading-card truncate">{c.name}</p>
                      {c.city && c.state && (
                        <p className="text-xs text-muted-foreground">
                          {c.city} · {c.state}
                        </p>
                      )}
                    </div>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatCNPJ(c.cnpj)}
                    </span>
                    <span className="text-sm text-foreground">
                      {c.subscription?.plan?.name ?? "—"}
                      {c.subscription?.plan?.price_monthly != null && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          {formatCentsToBRL(c.subscription.plan.price_monthly)}/mês
                        </span>
                      )}
                    </span>
                    <SubscriptionStatusBadge status={c.subscription?.status} className="justify-self-start" />
                    <span className="flex items-center gap-1 text-sm text-muted-foreground sm:justify-self-end">
                      <UsersIcon className="h-3.5 w-3.5" />
                      {c.user_count}
                    </span>
                    <ChevronRight className="hidden h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:block" />
                  </Link>
                  {c.subscription?.status === "trialing" && c.subscription.trial_ends_at && (
                    <p className="px-5 pb-3 text-[11px] text-pastel-lavender-foreground sm:hidden">
                      Trial até {format(parseISO(c.subscription.trial_ends_at), "dd/MM/yyyy")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Paginação */}
      {(page > 0 || hasNext) && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Página {page + 1}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminClinicas;
