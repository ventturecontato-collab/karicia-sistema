import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, Sparkles, Calendar, Zap } from "lucide-react";

import { useCreateClinicAdmin } from "@/hooks/useAdminClinics";
import { useSubscriptionPlans } from "@/hooks/useBilling";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatCentsToBRL } from "./adminFormatters";

type TrialOption = {
  id: "1" | "12" | "0";
  label: string;
  description: string;
  icon: typeof Sparkles;
};

const TRIAL_OPTIONS: TrialOption[] = [
  {
    id: "0",
    label: "Ativa imediatamente",
    description:
      "A clínica entra com acesso total liberado, sem período de teste.",
    icon: Zap,
  },
  {
    id: "1",
    label: "Trial de 1 mês",
    description:
      "Acesso liberado por 30 dias. Após esse período o acesso é suspenso até o administrador reativar.",
    icon: Sparkles,
  },
  {
    id: "12",
    label: "Trial de 12 meses",
    description:
      "Acesso liberado por 1 ano. Útil para clientes em condições especiais ou parceiros.",
    icon: Calendar,
  },
];

const AdminClinicaNova = () => {
  const navigate = useNavigate();
  const { data: plans, isLoading: plansLoading } = useSubscriptionPlans();
  const mutation = useCreateClinicAdmin();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    clinicName: "",
    cnpj: "",
    phone: "",
  });
  const [planSlug, setPlanSlug] = useState<string>("");
  const [trialOption, setTrialOption] = useState<TrialOption["id"]>("1");

  const formValid = useMemo(() => {
    return (
      form.fullName.trim().length >= 2 &&
      form.email.trim().includes("@") &&
      form.password.length >= 6 &&
      form.clinicName.trim().length >= 2 &&
      planSlug.length > 0
    );
  }, [form, planSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValid) return;

    const trialMonths = Number(trialOption);

    try {
      const result = await mutation.mutateAsync({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        clinicName: form.clinicName.trim(),
        cnpj: form.cnpj.trim() || undefined,
        phone: form.phone.trim() || undefined,
        planSlug,
        trialMonths,
      });
      navigate(`/admin/clinicas/${result.clinic_id}`);
    } catch {
      // toast já é mostrado pelo hook
    }
  };

  return (
    <div className="space-y-6 motion-safe:animate-fade-in">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 gap-1"
        onClick={() => navigate("/admin/clinicas")}
        type="button"
      >
        <ArrowLeft className="h-4 w-4" />
        Clínicas
      </Button>

      <PageHeader
        title="Nova clínica"
        subtitle="Cria a conta + usuário admin e define o período de trial"
        icon={<Building2 className="h-5 w-5" />}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados da clínica */}
        <section className="card-premium p-5 space-y-4">
          <SectionHeader title="Clínica" level={3} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Nome da clínica *"
              value={form.clinicName}
              onChange={(v) => setForm((f) => ({ ...f, clinicName: v }))}
              placeholder="Ex: Clínica Ventture Estética"
              required
            />
            <FormField
              label="CNPJ"
              value={form.cnpj}
              onChange={(v) => setForm((f) => ({ ...f, cnpj: v }))}
              placeholder="00.000.000/0000-00"
            />
            <FormField
              label="Telefone da clínica"
              value={form.phone}
              onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
              placeholder="(11) 99999-9999"
            />
          </div>
        </section>

        {/* Usuário admin */}
        <section className="card-premium p-5 space-y-4">
          <SectionHeader
            title="Usuário admin"
            description="Esse usuário será o admin_corporativo da clínica criada"
            level={3}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Nome completo *"
              value={form.fullName}
              onChange={(v) => setForm((f) => ({ ...f, fullName: v }))}
              placeholder="Ex: Rodrigo Silva"
              required
            />
            <FormField
              label="Email *"
              type="email"
              value={form.email}
              onChange={(v) => setForm((f) => ({ ...f, email: v }))}
              placeholder="rodrigo@clinica.com"
              required
            />
            <FormField
              label="Senha temporária *"
              type="password"
              value={form.password}
              onChange={(v) => setForm((f) => ({ ...f, password: v }))}
              placeholder="Mínimo 6 caracteres"
              hint="O cliente pode trocar depois pelo /configuracoes"
              required
            />
          </div>
        </section>

        {/* Plano */}
        <section className="card-premium p-5 space-y-4">
          <SectionHeader title="Plano" level={3} />
          {plansLoading ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {(plans || []).map((p) => {
                const active = planSlug === p.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => setPlanSlug(p.slug)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-all",
                      active
                        ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                        : "border-border/60 hover:border-border hover:bg-muted/30",
                    )}
                  >
                    <p className="heading-card">{p.name}</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                      {formatCentsToBRL(p.price_monthly)}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        /mês
                      </span>
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {p.max_patients
                        ? `Até ${p.max_patients} pacientes`
                        : "Pacientes ilimitados"}
                      {" · "}
                      {p.max_users
                        ? `${p.max_users} usuários`
                        : "Usuários ilimitados"}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Trial */}
        <section className="card-premium p-5 space-y-4">
          <SectionHeader
            title="Período de acesso"
            description="Defina se a clínica entra ativa ou em período de teste"
            level={3}
          />
          <div className="grid gap-3">
            {TRIAL_OPTIONS.map((opt) => {
              const active = trialOption === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrialOption(opt.id)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 text-left transition-all",
                    active
                      ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                      : "border-border/60 hover:border-border hover:bg-muted/30",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      active
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="heading-card">{opt.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {opt.description}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "h-5 w-5 shrink-0 rounded-full border-2",
                      active
                        ? "border-primary bg-primary"
                        : "border-border bg-background",
                    )}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/admin/clinicas")}
            disabled={mutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={!formValid || mutation.isPending}
            className="min-w-[10rem]"
          >
            {mutation.isPending ? "Criando..." : "Criar clínica"}
          </Button>
        </div>
      </form>
    </div>
  );
};

interface FormFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  hint?: string;
}

const FormField = ({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required,
  hint,
}: FormFieldProps) => (
  <div className="space-y-1.5">
    <Label className="text-sm">{label}</Label>
    <Input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      autoComplete={type === "password" ? "new-password" : undefined}
    />
    {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
  </div>
);

export default AdminClinicaNova;
