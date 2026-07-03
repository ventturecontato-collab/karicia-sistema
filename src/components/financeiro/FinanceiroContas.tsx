import { useQuery } from "@tanstack/react-query";
import { Landmark, Wallet } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/utils/formatters";

interface FinAccount {
  id: string;
  name: string;
  bank_name: string;
  account_type: string;
  current_balance: number;
}

/** Conta "Caixa" se o tipo indicar dinheiro em espécie; senão banco. */
const isCash = (a: FinAccount) =>
  /caixa|dinheiro|cash/i.test(`${a.account_type} ${a.bank_name} ${a.name}`);

const FinanceiroContas = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ["fin-accounts", clinicId],
    enabled: !!clinicId,
    staleTime: 60_000,
    queryFn: async (): Promise<FinAccount[]> => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("bank_accounts")
        .select("id, name, bank_name, account_type, current_balance")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return (data ?? []) as FinAccount[];
    },
  });

  const total = accounts.reduce((s, a) => s + Number(a.current_balance), 0);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
        <Landmark className="mb-3 h-10 w-10 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">Nenhuma conta financeira cadastrada.</p>
        <p className="mt-1 text-xs text-muted-foreground">
          As contas usadas na conciliação bancária aparecem aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {accounts.map((a) => {
        const cash = isCash(a);
        const Icon = cash ? Wallet : Landmark;
        return (
          <Card key={a.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-foreground">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{cash ? "Caixa" : a.bank_name || "Conta corrente"}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Saldo atual</p>
                <p className="font-display text-lg font-bold tabular-nums">{formatCurrency(Number(a.current_balance))}</p>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Card className="bg-muted/40">
        <CardContent className="flex items-center justify-between p-4">
          <span className="text-sm font-medium text-muted-foreground">Saldo total</span>
          <span className="font-display text-xl font-bold tabular-nums">{formatCurrency(total)}</span>
        </CardContent>
      </Card>
    </div>
  );
};

export default FinanceiroContas;
