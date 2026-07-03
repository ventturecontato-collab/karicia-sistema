import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { SubscriptionStatus, SubscriptionPlan } from "@/hooks/useBilling";

const BILLING_API = "/api/billing";

export interface AdminClinicSubscription {
  id: string;
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  canceled_at: string | null;
  asaas_customer_id: string | null;
  asaas_subscription_id: string | null;
  plan: Pick<SubscriptionPlan, "id" | "name" | "slug" | "price_monthly"> | null;
}

export interface AdminClinicRow {
  id: string;
  name: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  state: string | null;
  status: string;
  created_at: string;
  subscription: AdminClinicSubscription | null;
  user_count: number;
}

export interface AdminClinicsFilters {
  search?: string;
  subscriptionStatus?: SubscriptionStatus;
  planSlug?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminPayment {
  id: string;
  amount: number;
  status: string;
  billing_type: string | null;
  asaas_payment_id: string | null;
  created_at: string;
  clinic_id: string;
  clinic_name?: string;
}

export interface AdminClinicUser {
  user_id: string;
  full_name: string;
  email: string;
  role: string | null;
  is_primary: boolean | null;
  created_at: string;
}

export interface AdminClinicDetail extends AdminClinicRow {
  payments: AdminPayment[];
  users: AdminClinicUser[];
}

const SUBSCRIPTION_SELECT =
  "id, status, trial_ends_at, current_period_start, current_period_end, canceled_at, asaas_customer_id, asaas_subscription_id, plan_id, plan:subscription_plans(id, name, slug, price_monthly)";

const buildClinicRow = (
  raw: any,
  userCount: number,
): AdminClinicRow => ({
  id: raw.id,
  name: raw.name,
  cnpj: raw.cnpj,
  phone: raw.phone,
  email: raw.email,
  city: raw.city,
  state: raw.state,
  status: raw.status,
  created_at: raw.created_at,
  subscription: Array.isArray(raw.subscriptions)
    ? raw.subscriptions[0] ?? null
    : raw.subscriptions ?? null,
  user_count: userCount,
});

export const useAdminClinics = (filters: AdminClinicsFilters = {}) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<{ data: AdminClinicRow[]; count: number }>({
    queryKey: ["admin-clinics", filters],
    enabled,
    staleTime: 30 * 1000,
    queryFn: async () => {
      const page = filters.page ?? 0;
      const pageSize = filters.pageSize ?? 20;

      let query = supabase
        .from("clinics")
        .select(
          `id, name, cnpj, phone, email, city, state, status, created_at, subscriptions(${SUBSCRIPTION_SELECT})`,
          { count: "exact" },
        )
        .order("created_at", { ascending: false });

      if (filters.search && filters.search.trim().length > 0) {
        const term = `%${filters.search.trim()}%`;
        query = query.or(`name.ilike.${term},cnpj.ilike.${term}`);
      }

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      let rows = (data || []) as any[];

      // Filtro de status/plano client-side (depende do join)
      if (filters.subscriptionStatus) {
        rows = rows.filter((r) => {
          const sub = Array.isArray(r.subscriptions) ? r.subscriptions[0] : r.subscriptions;
          return sub?.status === filters.subscriptionStatus;
        });
      }
      if (filters.planSlug) {
        rows = rows.filter((r) => {
          const sub = Array.isArray(r.subscriptions) ? r.subscriptions[0] : r.subscriptions;
          return sub?.plan?.slug === filters.planSlug;
        });
      }

      // Contagem de usuários por clínica
      const clinicIds = rows.map((r) => r.id);
      const userCounts = new Map<string, number>();
      if (clinicIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("clinic_id")
          .in("clinic_id", clinicIds);
        for (const p of profiles || []) {
          if (!p.clinic_id) continue;
          userCounts.set(p.clinic_id, (userCounts.get(p.clinic_id) ?? 0) + 1);
        }
      }

      return {
        data: rows.map((r) => buildClinicRow(r, userCounts.get(r.id) ?? 0)),
        count: count ?? rows.length,
      };
    },
  });
};

export const useAdminClinic = (id: string | undefined) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin") && !!id;

  return useQuery<AdminClinicDetail | null>({
    queryKey: ["admin-clinic", id],
    enabled,
    staleTime: 30 * 1000,
    queryFn: async () => {
      if (!id) return null;

      const [clinicResp, paymentsResp, usersResp] = await Promise.all([
        supabase
          .from("clinics")
          .select(
            `id, name, cnpj, phone, email, city, state, status, created_at, subscriptions(${SUBSCRIPTION_SELECT})`,
          )
          .eq("id", id)
          .maybeSingle(),
        supabase
          .from("payments")
          .select(
            "id, amount, status, billing_type, asaas_payment_id, created_at, clinic_id",
          )
          .eq("clinic_id", id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("profiles")
          .select("user_id, full_name, email, created_at")
          .eq("clinic_id", id)
          .order("created_at", { ascending: false }),
      ]);

      if (clinicResp.error) throw clinicResp.error;
      if (!clinicResp.data) return null;

      // Roles desses usuários
      const userIds = (usersResp.data || []).map((u) => u.user_id);
      const rolesByUser = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role")
          .in("user_id", userIds);
        for (const r of rolesData || []) {
          if (!rolesByUser.has(r.user_id)) rolesByUser.set(r.user_id, r.role);
        }
      }

      const users: AdminClinicUser[] = (usersResp.data || []).map((u) => ({
        user_id: u.user_id,
        full_name: u.full_name,
        email: u.email,
        role: rolesByUser.get(u.user_id) ?? null,
        is_primary: null,
        created_at: u.created_at,
      }));

      const userCount = users.length;

      const row = buildClinicRow(clinicResp.data, userCount);

      return {
        ...row,
        payments: (paymentsResp.data || []) as AdminPayment[],
        users,
      };
    },
  });
};

export interface AdminPaymentsFilters {
  search?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export const useAdminPayments = (filters: AdminPaymentsFilters = {}) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<{ data: AdminPayment[]; count: number }>({
    queryKey: ["admin-payments", filters],
    enabled,
    staleTime: 30 * 1000,
    queryFn: async () => {
      const page = filters.page ?? 0;
      const pageSize = filters.pageSize ?? 30;

      let query = supabase
        .from("payments")
        .select(
          "id, amount, status, billing_type, asaas_payment_id, created_at, clinic_id, clinic:clinics(name)",
          { count: "exact" },
        )
        .order("created_at", { ascending: false });

      if (filters.status) query = query.eq("status", filters.status);
      if (filters.dateFrom) query = query.gte("created_at", filters.dateFrom);
      if (filters.dateTo) query = query.lte("created_at", filters.dateTo);

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      let rows = (data || []) as any[];
      if (filters.search && filters.search.trim().length > 0) {
        const term = filters.search.trim().toLowerCase();
        rows = rows.filter((r) =>
          r.clinic?.name?.toLowerCase().includes(term),
        );
      }

      const mapped: AdminPayment[] = rows.map((r) => ({
        id: r.id,
        amount: r.amount,
        status: r.status,
        billing_type: r.billing_type,
        asaas_payment_id: r.asaas_payment_id,
        created_at: r.created_at,
        clinic_id: r.clinic_id,
        clinic_name: r.clinic?.name ?? undefined,
      }));

      return { data: mapped, count: count ?? mapped.length };
    },
  });
};

// =========== Mutations ===========

const invalidateAdminQueries = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["admin-clinics"] });
  qc.invalidateQueries({ queryKey: ["admin-clinic"] });
  qc.invalidateQueries({ queryKey: ["admin-metrics"] });
  qc.invalidateQueries({ queryKey: ["admin-payments"] });
};

export const useUpdateClinicStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("clinics")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateAdminQueries(qc);
      toast.success("Status da clínica atualizado");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useCancelClinicSubscription = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ subscriptionId }: { subscriptionId: string }) => {
      const { error } = await supabase
        .from("subscriptions")
        .update({
          status: "canceled",
          canceled_at: new Date().toISOString(),
        })
        .eq("id", subscriptionId);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateAdminQueries(qc);
      toast.success("Assinatura cancelada");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useReactivateClinicSubscription = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      subscriptionId,
      asTrial,
      trialDays,
    }: {
      subscriptionId: string;
      asTrial?: boolean;
      trialDays?: number;
    }) => {
      const updates: Record<string, unknown> = {
        canceled_at: null,
      };

      if (asTrial) {
        const trialEnd = new Date();
        trialEnd.setDate(trialEnd.getDate() + (trialDays ?? 30));
        updates.status = "trialing";
        updates.trial_ends_at = trialEnd.toISOString();
      } else {
        updates.status = "active";
      }

      const { error } = await supabase
        .from("subscriptions")
        .update(updates)
        .eq("id", subscriptionId);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateAdminQueries(qc);
      toast.success("Assinatura reativada");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useChangeClinicPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      subscriptionId,
      planId,
    }: {
      subscriptionId: string;
      planId: string;
    }) => {
      const { error } = await supabase
        .from("subscriptions")
        .update({ plan_id: planId })
        .eq("id", subscriptionId);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateAdminQueries(qc);
      toast.success("Plano alterado");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// =========== Cria nova clínica + usuário admin via backend ===========

export interface CreateClinicAdminPayload {
  email: string;
  password: string;
  fullName: string;
  clinicName: string;
  cnpj?: string;
  phone?: string;
  planSlug: string;
  trialMonths: number; // 0 = sem trial (cobrança imediata), 1, 12, etc.
}

export interface CreateClinicAdminResult {
  user_id: string;
  clinic_id: string;
  subscription_id: string;
  status: string;
  trial_ends_at: string | null;
}

export const useCreateClinicAdmin = () => {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation<CreateClinicAdminResult, Error, CreateClinicAdminPayload>({
    mutationFn: async (payload) => {
      const token = session?.access_token;
      if (!token) throw new Error("Sessão expirada — faça login novamente");

      const res = await fetch(`${BILLING_API}/admin-create-clinic`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao criar clínica");
      return json.data as CreateClinicAdminResult;
    },
    onSuccess: () => {
      invalidateAdminQueries(qc);
      toast.success("Clínica criada com sucesso");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

// =========== Listagem global de usuários ===========

export interface AdminUserRow {
  user_id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  clinic_id: string | null;
  clinic_name: string | null;
  role: string | null;
  created_at: string;
}

export interface AdminUsersFilters {
  search?: string;
  page?: number;
  pageSize?: number;
}

export const useAdminUsers = (filters: AdminUsersFilters = {}) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<{ data: AdminUserRow[]; count: number }>({
    queryKey: ["admin-users", filters],
    enabled,
    staleTime: 30 * 1000,
    queryFn: async () => {
      const page = filters.page ?? 0;
      const pageSize = filters.pageSize ?? 30;

      let query = supabase
        .from("profiles")
        .select(
          "user_id, full_name, email, avatar_url, clinic_id, created_at, clinic:clinics(name)",
          { count: "exact" },
        )
        .order("created_at", { ascending: false });

      if (filters.search && filters.search.trim().length > 0) {
        const term = `%${filters.search.trim()}%`;
        query = query.or(`full_name.ilike.${term},email.ilike.${term}`);
      }

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      const rows = (data || []) as any[];

      // Roles em batch
      const userIds = rows.map((r) => r.user_id);
      const rolesByUser = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role")
          .in("user_id", userIds);
        for (const r of rolesData || []) {
          if (!rolesByUser.has(r.user_id)) rolesByUser.set(r.user_id, r.role);
        }
      }

      const mapped: AdminUserRow[] = rows.map((r) => ({
        user_id: r.user_id,
        full_name: r.full_name,
        email: r.email,
        avatar_url: r.avatar_url,
        clinic_id: r.clinic_id,
        clinic_name: r.clinic?.name ?? null,
        role: rolesByUser.get(r.user_id) ?? null,
        created_at: r.created_at,
      }));

      return { data: mapped, count: count ?? mapped.length };
    },
  });
};
