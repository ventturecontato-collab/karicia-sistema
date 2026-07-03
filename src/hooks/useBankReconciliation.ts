import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface BankAccount {
  id: string;
  clinic_id: string;
  name: string;
  bank_name: string;
  account_type: string;
  agency: string | null;
  account_number: string | null;
  initial_balance: number;
  current_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BankImport {
  id: string;
  clinic_id: string;
  bank_account_id: string;
  file_name: string;
  file_type: string;
  period_start: string;
  period_end: string;
  total_transactions: number;
  auto_matched: number;
  pending_match: number;
  status: string;
  column_mapping: any;
  created_at: string;
}

export interface BankTransaction {
  id: string;
  clinic_id: string;
  import_id: string;
  bank_account_id: string;
  date: string;
  description: string;
  amount: number;
  type: string;
  balance: number | null;
  status: string;
  match_confidence: number | null;
  matched_transaction_id: string | null;
  ignore_reason: string | null;
  created_at: string;
}

export function useBankReconciliation(accountId?: string) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const clinicId = profile?.clinic_id;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["bank-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["bank-imports"] });
    queryClient.invalidateQueries({ queryKey: ["bank-reconciliation-summary"] });
  };

  const accountsQuery = useQuery({
    queryKey: ["bank-accounts", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("bank_accounts")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data as BankAccount[];
    },
    enabled: !!clinicId,
  });

  const transactionsQuery = useQuery({
    queryKey: ["bank-transactions", clinicId, accountId],
    queryFn: async () => {
      if (!clinicId || !accountId) return [];
      const { data, error } = await supabase
        .from("bank_transactions")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("bank_account_id", accountId)
        .order("date", { ascending: false });
      if (error) throw error;
      return data as BankTransaction[];
    },
    enabled: !!clinicId && !!accountId,
  });

  const importsQuery = useQuery({
    queryKey: ["bank-imports", clinicId, accountId],
    queryFn: async () => {
      if (!clinicId || !accountId) return [];
      const { data, error } = await supabase
        .from("bank_imports")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("bank_account_id", accountId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as BankImport[];
    },
    enabled: !!clinicId && !!accountId,
  });

  const summaryQuery = useQuery({
    queryKey: ["bank-reconciliation-summary", clinicId, accountId],
    queryFn: async () => {
      if (!clinicId || !accountId) return null;
      const { data: txs, error: txsError } = await supabase
        .from("bank_transactions")
        .select("amount, type, status")
        .eq("clinic_id", clinicId)
        .eq("bank_account_id", accountId);
      if (txsError) throw txsError;

      const pending = (txs || []).filter((t) => t.status === "pending");
      const matched = (txs || []).filter((t) => t.status === "matched");
      const ignored = (txs || []).filter((t) => t.status === "ignored");
      const bankTotal = (txs || [])
        .filter((t) => t.status !== "ignored")
        .reduce((s, t) => s + (t.type === "credit" ? Number(t.amount) : -Number(t.amount)), 0);

      // Get system balance
      const { data: sysTxs, error: sysTxsError } = await supabase
        .from("financial_transactions")
        .select("amount, type")
        .eq("clinic_id", clinicId);
      if (sysTxsError) throw sysTxsError;

      const systemTotal = (sysTxs || []).reduce(
        (s, t) => s + (t.type === "receita" ? Number(t.amount) : -Number(t.amount)),
        0
      );

      return {
        systemBalance: systemTotal,
        bankBalance: bankTotal,
        difference: bankTotal - systemTotal,
        pendingCount: pending.length,
        matchedCount: matched.length,
        ignoredCount: ignored.length,
        unmatchedBankCount: pending.length,
      };
    },
    enabled: !!clinicId && !!accountId,
  });

  const createAccount = useMutation({
    mutationFn: async (account: Omit<BankAccount, "id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("bank_accounts")
        .insert(account)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { invalidateAll(); toast.success("Conta criada!"); },
    onError: () => toast.error("Erro ao criar conta bancária"),
  });

  const createImport = useMutation({
    mutationFn: async (imp: Omit<BankImport, "id" | "created_at">) => {
      const { data, error } = await supabase
        .from("bank_imports")
        .insert(imp)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateAll,
    onError: () => toast.error("Erro ao importar extrato"),
  });

  const insertBankTransactions = useMutation({
    mutationFn: async (txs: Omit<BankTransaction, "id" | "created_at">[]) => {
      const { data, error } = await supabase
        .from("bank_transactions")
        .insert(txs)
        .select();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateAll,
    onError: () => toast.error("Erro ao importar transações"),
  });

  const updateBankTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<BankTransaction> & { id: string }) => {
      const { data, error } = await supabase
        .from("bank_transactions")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateAll,
    onError: () => toast.error("Erro ao atualizar transação"),
  });

  const updateImport = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<BankImport> & { id: string }) => {
      const { data, error } = await supabase
        .from("bank_imports")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateAll,
    onError: () => toast.error("Erro ao atualizar importação"),
  });

  const matchTransaction = useMutation({
    mutationFn: async ({
      bankTxId,
      systemTxId,
      confidence,
    }: {
      bankTxId: string;
      systemTxId: string;
      confidence: number;
    }) => {
      const { error } = await supabase
        .from("bank_transactions")
        .update({
          status: "matched",
          matched_transaction_id: systemTxId,
          match_confidence: confidence,
        })
        .eq("id", bankTxId);
      if (error) throw error;
    },
    onSuccess: () => { invalidateAll(); toast.success("Transação conciliada!"); },
    onError: () => toast.error("Erro ao conciliar transação"),
  });

  const ignoreTransaction = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { error } = await supabase
        .from("bank_transactions")
        .update({ status: "ignored", ignore_reason: reason })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidateAll,
    onError: () => toast.error("Erro ao ignorar transação"),
  });

  return {
    accounts: accountsQuery.data || [],
    accountsLoading: accountsQuery.isLoading,
    transactions: transactionsQuery.data || [],
    transactionsLoading: transactionsQuery.isLoading,
    imports: importsQuery.data || [],
    summary: summaryQuery.data,
    createAccount,
    createImport,
    insertBankTransactions,
    updateBankTransaction,
    updateImport,
    matchTransaction,
    ignoreTransaction,
  };
}
