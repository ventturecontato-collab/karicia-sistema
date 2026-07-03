import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { startOfMonth, endOfMonth, subMonths, format, differenceInDays, addDays } from "date-fns";
import type { FinancialTransaction, FinancialGoal } from "@/types/clinic";

export interface FinancialFilters {
  dateFrom: string;
  dateTo: string;
  type?: string;
  category?: string;
  status?: string;
  paymentMethod?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface FinancialMetrics {
  totalRevenue: number;
  totalEntries: number;
  totalExits: number;
  entryCount: number;
  exitCount: number;
  ticketMedio: number;
  revenueChange: number;
}

const defaultFilters = (): FinancialFilters => ({
  dateFrom: format(startOfMonth(new Date()), "yyyy-MM-dd"),
  dateTo: format(endOfMonth(new Date()), "yyyy-MM-dd"),
  page: 0,
  pageSize: 20,
});

export function useFinancial(filters: FinancialFilters = defaultFilters(), enabledQueries?: {
  transactions?: boolean;
  metrics?: boolean;
  evolution?: boolean;
  categories?: boolean;
  pending?: boolean;
  goals?: boolean;
}) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const clinicId = profile?.clinic_id;

  const transactionsQuery = useQuery({
    queryKey: ["financial-transactions", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return { data: [] as FinancialTransaction[], count: 0 };

      let query = supabase
        .from("financial_transactions")
        .select("*", { count: "exact" })
        .eq("clinic_id", clinicId)
        .gte("date", filters.dateFrom)
        .lte("date", filters.dateTo);

      if (filters.type && filters.type !== "todos") query = query.eq("type", filters.type);
      if (filters.category) query = query.eq("category", filters.category);
      if (filters.status && filters.status !== "todos") query = query.eq("status", filters.status);
      if (filters.paymentMethod) query = query.eq("payment_method", filters.paymentMethod);
      if (filters.search) query = query.ilike("description", `%${filters.search}%`);

      const sortCol = filters.sortBy || "date";
      const sortOrd = filters.sortOrder === "asc" ? true : false;
      query = query.order(sortCol, { ascending: sortOrd });

      const page = filters.page || 0;
      const size = filters.pageSize || 20;
      query = query.range(page * size, (page + 1) * size - 1);

      const { data, count, error } = await query;
      if (error) throw error;
      return { data: (data || []) as FinancialTransaction[], count: count || 0 };
    },
    enabled: !!clinicId && enabledQueries?.transactions !== false,
    staleTime: 30_000,
  });

  const metricsQuery = useQuery({
    queryKey: ["financial-metrics", clinicId, filters.dateFrom, filters.dateTo],
    queryFn: async (): Promise<FinancialMetrics> => {
      if (!clinicId) return { totalRevenue: 0, totalEntries: 0, totalExits: 0, entryCount: 0, exitCount: 0, ticketMedio: 0, revenueChange: 0 };

      const { data: current, error: e1 } = await supabase
        .from("financial_transactions")
        .select("type, amount, status")
        .eq("clinic_id", clinicId)
        .gte("date", filters.dateFrom)
        .lte("date", filters.dateTo);
      if (e1) throw e1;

      const entries = (current || []).filter((t) => t.type === "receita");
      const exits = (current || []).filter((t) => t.type === "despesa");
      const totalEntries = entries.reduce((s, t) => s + Number(t.amount), 0);
      const totalExits = exits.reduce((s, t) => s + Number(t.amount), 0);

      // Previous period
      const days = differenceInDays(new Date(filters.dateTo), new Date(filters.dateFrom)) + 1;
      const prevFrom = format(addDays(new Date(filters.dateFrom), -days), "yyyy-MM-dd");
      const prevTo = format(addDays(new Date(filters.dateFrom), -1), "yyyy-MM-dd");

      const { data: prev, error: e2 } = await supabase
        .from("financial_transactions")
        .select("type, amount")
        .eq("clinic_id", clinicId)
        .gte("date", prevFrom)
        .lte("date", prevTo);
      if (e2) throw e2;

      const prevEntries = (prev || []).filter((t) => t.type === "receita").reduce((s, t) => s + Number(t.amount), 0);
      const prevExits = (prev || []).filter((t) => t.type === "despesa").reduce((s, t) => s + Number(t.amount), 0);
      const prevRevenue = prevEntries - prevExits;
      const currentRevenue = totalEntries - totalExits;
      const revenueChange = prevRevenue > 0 ? ((currentRevenue - prevRevenue) / prevRevenue) * 100 : 0;

      const paidEntries = entries.filter((t) => t.status === "pago");
      const paidTotal = paidEntries.reduce((s, t) => s + Number(t.amount), 0);
      const ticketMedio = paidEntries.length > 0 ? paidTotal / paidEntries.length : 0;

      return {
        totalRevenue: currentRevenue,
        totalEntries,
        totalExits,
        entryCount: entries.length,
        exitCount: exits.length,
        ticketMedio,
        revenueChange,
      };
    },
    enabled: !!clinicId && enabledQueries?.metrics !== false,
    staleTime: 30_000,
  });

  // Optimized: single query for 6 months instead of 6 separate queries
  const monthlyEvolutionQuery = useQuery({
    queryKey: ["financial-evolution", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const sixMonthsAgo = subMonths(new Date(), 5);
      const rangeStart = format(startOfMonth(sixMonthsAgo), "yyyy-MM-dd");
      const rangeEnd = format(endOfMonth(new Date()), "yyyy-MM-dd");

      const { data, error } = await supabase
        .from("financial_transactions")
        .select("type, amount, date")
        .eq("clinic_id", clinicId)
        .gte("date", rangeStart)
        .lte("date", rangeEnd);
      if (error) throw error;

      const months = Array.from({ length: 6 }, (_, i) => {
        const d = subMonths(new Date(), 5 - i);
        return {
          month: format(d, "MMM/yy"),
          start: format(startOfMonth(d), "yyyy-MM-dd"),
          end: format(endOfMonth(d), "yyyy-MM-dd"),
        };
      });

      return months.map((m) => {
        const monthTxns = (data || []).filter((t) => t.date >= m.start && t.date <= m.end);
        const entradas = monthTxns.filter((t) => t.type === "receita").reduce((s, t) => s + Number(t.amount), 0);
        const saidas = monthTxns.filter((t) => t.type === "despesa").reduce((s, t) => s + Number(t.amount), 0);
        return { month: m.month, entradas, saidas, faturamento: entradas - saidas };
      });
    },
    enabled: !!clinicId && enabledQueries?.evolution !== false,
    staleTime: 60_000,
  });

  const categoryBreakdownQuery = useQuery({
    queryKey: ["financial-categories", clinicId, filters.dateFrom, filters.dateTo],
    queryFn: async () => {
      if (!clinicId) return { receitas: [], despesas: [] };
      const { data, error } = await supabase
        .from("financial_transactions")
        .select("type, category, amount")
        .eq("clinic_id", clinicId)
        .gte("date", filters.dateFrom)
        .lte("date", filters.dateTo);
      if (error) throw error;

      const groupBy = (items: typeof data, type: string) => {
        const map: Record<string, number> = {};
        (items || []).filter((t) => t.type === type).forEach((t) => {
          const cat = t.category || "Outros";
          map[cat] = (map[cat] || 0) + Number(t.amount);
        });
        return Object.entries(map).map(([name, value]) => ({ name, value }));
      };

      return { receitas: groupBy(data, "receita"), despesas: groupBy(data, "despesa") };
    },
    enabled: !!clinicId && enabledQueries?.categories !== false,
    staleTime: 30_000,
  });

  const pendingQuery = useQuery({
    queryKey: ["financial-pending", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("financial_transactions")
        .select("*")
        .eq("clinic_id", clinicId)
        .in("status", ["pendente", "vencido"])
        .order("due_date", { ascending: true });
      if (error) throw error;
      return (data || []) as FinancialTransaction[];
    },
    enabled: !!clinicId && enabledQueries?.pending !== false,
    staleTime: 30_000,
  });

  const goalsQuery = useQuery({
    queryKey: ["financial-goals", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("financial_goals")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("period_start", { ascending: false });
      if (error) throw error;
      return (data || []) as FinancialGoal[];
    },
    enabled: !!clinicId && enabledQueries?.goals !== false,
    staleTime: 30_000,
  });

  const createTransaction = useMutation({
    mutationFn: async (tx: Omit<FinancialTransaction, "id" | "created_at">) => {
      const { data, error } = await supabase.from("financial_transactions").insert(tx).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["financial-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["financial-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["financial-categories"] });
      queryClient.invalidateQueries({ queryKey: ["financial-pending"] });
    },
    onError: () => toast.error("Erro ao criar transação"),
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<FinancialTransaction> & { id: string }) => {
      const { data, error } = await supabase.from("financial_transactions").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["financial-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["financial-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["financial-categories"] });
      queryClient.invalidateQueries({ queryKey: ["financial-pending"] });
    },
    onError: () => toast.error("Erro ao atualizar transação"),
  });

  const deleteTransaction = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("financial_transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["financial-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["financial-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["financial-evolution"] });
      queryClient.invalidateQueries({ queryKey: ["financial-categories"] });
      queryClient.invalidateQueries({ queryKey: ["financial-pending"] });
    },
    onError: () => toast.error("Erro ao excluir transação"),
  });

  const createGoal = useMutation({
    mutationFn: async (goal: Omit<FinancialGoal, "id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase.from("financial_goals").insert(goal).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-goals"] }),
    onError: () => toast.error("Erro ao criar meta"),
  });

  const updateGoal = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<FinancialGoal> & { id: string }) => {
      const { data, error } = await supabase.from("financial_goals").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-goals"] }),
    onError: () => toast.error("Erro ao atualizar meta"),
  });

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("financial_goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-goals"] }),
    onError: () => toast.error("Erro ao excluir meta"),
  });

  return {
    transactions: transactionsQuery.data?.data || [],
    transactionCount: transactionsQuery.data?.count || 0,
    transactionsLoading: transactionsQuery.isLoading,
    metrics: metricsQuery.data,
    metricsLoading: metricsQuery.isLoading,
    monthlyEvolution: monthlyEvolutionQuery.data || [],
    categoryBreakdown: categoryBreakdownQuery.data || { receitas: [], despesas: [] },
    pendingTransactions: pendingQuery.data || [],
    goals: goalsQuery.data || [],
    goalsLoading: goalsQuery.isLoading,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createGoal,
    updateGoal,
    deleteGoal,
  };
}
