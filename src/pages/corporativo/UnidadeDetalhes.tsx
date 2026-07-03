import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Users,
  CalendarDays,
  DollarSign,
  UserPlus,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccessibleClinics } from "@/hooks/useAccessibleClinics";
import { useCorporate } from "@/hooks/useCorporateAuth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const statusConfig: Record<string, { color: string; label: string }> = {
  ativa: { color: "bg-emerald-500", label: "Ativa" },
  inativa: { color: "bg-gray-400", label: "Inativa" },
  implantacao: { color: "bg-amber-500", label: "Implantação" },
  fechando: { color: "bg-red-500", label: "Fechando" },
};

const formatCurrency = (value: number) =>
  value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

const UnidadeDetalhes = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { clinics, isLoading: clinicsLoading } = useAccessibleClinics();
  const { switchClinic } = useCorporate();

  const clinic = clinics.find((c) => c.id === id) ?? null;

  const status = clinic
    ? statusConfig[clinic.status] ?? { color: "bg-gray-400", label: clinic.status }
    : null;

  // Fetch unit-specific stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["unit-stats", id],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const monthStart = `${today.slice(0, 7)}-01`;

      const [patientsRes, appointmentsRes, revenueRes, leadsRes] =
        await Promise.all([
          supabase
            .from("patients")
            .select("id", { count: "exact", head: true })
            .eq("clinic_id", id!),
          supabase
            .from("appointments")
            .select("id", { count: "exact", head: true })
            .eq("clinic_id", id!)
            .eq("date", today),
          supabase
            .from("financial_transactions")
            .select("amount")
            .eq("clinic_id", id!)
            .eq("type", "receita")
            .gte("date", monthStart)
            .lte("date", today),
          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .eq("clinic_id", id!)
            .in("status", ["novo", "em_contato", "interessado"]),
        ]);

      const revenue = (revenueRes.data ?? []).reduce(
        (sum, t) => sum + (t.amount ?? 0),
        0
      );

      return {
        patients: patientsRes.count ?? 0,
        appointmentsToday: appointmentsRes.count ?? 0,
        monthlyRevenue: revenue,
        activeLeads: leadsRes.count ?? 0,
      };
    },
    enabled: !!id,
  });

  const handleAccessUnit = async () => {
    if (!id) return;
    await switchClinic(id);
    navigate("/");
  };

  if (clinicsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Building2 className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h2 className="text-lg font-semibold">Unidade não encontrada</h2>
        <p className="text-sm text-muted-foreground mt-1">
          A unidade solicitada não existe ou você não tem acesso.
        </p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => navigate("/corporativo/unidades")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar para Unidades
        </Button>
      </div>
    );
  }

  const infoItems = [
    { label: "Nome", value: clinic.name },
    { label: "CNPJ", value: clinic.cnpj },
    { label: "Telefone", value: clinic.phone, icon: Phone },
    { label: "E-mail", value: clinic.email, icon: Mail },
    { label: "Endereço", value: clinic.address, icon: MapPin },
    {
      label: "Cidade / Estado",
      value:
        clinic.city || clinic.state
          ? `${clinic.city ?? ""}${clinic.city && clinic.state ? ", " : ""}${clinic.state ?? ""}`
          : null,
    },
  ];

  const statCards = [
    {
      label: "Pacientes",
      value: stats?.patients ?? 0,
      icon: Users,
      format: (v: number) => v.toLocaleString("pt-BR"),
      color: "text-blue-600",
      bg: "bg-blue-500/10",
    },
    {
      label: "Consultas Hoje",
      value: stats?.appointmentsToday ?? 0,
      icon: CalendarDays,
      format: (v: number) => v.toLocaleString("pt-BR"),
      color: "text-emerald-600",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Receita Mensal",
      value: stats?.monthlyRevenue ?? 0,
      icon: DollarSign,
      format: formatCurrency,
      color: "text-amber-600",
      bg: "bg-amber-500/10",
    },
    {
      label: "Leads Ativos",
      value: stats?.activeLeads ?? 0,
      icon: UserPlus,
      format: (v: number) => v.toLocaleString("pt-BR"),
      color: "text-purple-600",
      bg: "bg-purple-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/corporativo/unidades")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {clinic.name}
              </h1>
              {status && (
                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      status.color
                    )}
                  />
                  {status.label}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Detalhes e informações da unidade
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() =>
              navigate(`/corporativo/unidades/${clinic.id}/editar`)
            }
          >
            <Pencil className="mr-2 h-4 w-4" />
            Editar
          </Button>
          <Button onClick={handleAccessUnit}>
            <Building2 className="mr-2 h-4 w-4" />
            Acessar Unidade
          </Button>
        </div>
      </div>

      {/* Info section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações da Unidade</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {infoItems.map(
              (item) =>
                item.value && (
                  <div key={item.label}>
                    <dt className="text-xs text-muted-foreground mb-1">
                      {item.label}
                    </dt>
                    <dd className="text-sm font-medium flex items-center gap-1.5">
                      {item.icon && (
                        <item.icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                      {item.value}
                    </dd>
                  </div>
                )
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-4 p-4">
              <div className={cn("rounded-md p-2.5", stat.bg)}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  {stat.label}
                </p>
                <p className="text-lg font-semibold">
                  {statsLoading ? (
                    <Skeleton className="h-5 w-12 inline-block" />
                  ) : (
                    stat.format(stat.value)
                  )}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default UnidadeDetalhes;
