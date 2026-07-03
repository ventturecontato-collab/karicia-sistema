import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export type PaymentMethodKind =
  | "dinheiro"
  | "pix"
  | "cartao_credito"
  | "cartao_debito"
  | "boleto"
  | "transferencia"
  | "plano_saude"
  | "outro";

export interface PaymentMethod {
  id: string;
  clinic_id: string;
  name: string;
  kind: PaymentMethodKind;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Fallback (enum legado) caso a clínica ainda não tenha métodos na tabela. */
export const FALLBACK_PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartao_debito", label: "Cartão de Débito" },
  { value: "cartao_credito", label: "Cartão de Crédito" },
  { value: "pix", label: "PIX" },
  { value: "plano_saude", label: "Plano de Saúde" },
  { value: "transferencia", label: "Transferência" },
  { value: "boleto", label: "Boleto" },
  { value: "outros", label: "Outros" },
];

// Tabela nova ainda não está nos tipos gerados — cast pontual (padrão do projeto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/** Lista métodos de pagamento da clínica (todos, p/ gestão). */
export const usePaymentMethods = (onlyActive = false) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["payment-methods", clinicId, onlyActive],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<PaymentMethod[]> => {
      if (!clinicId) return [];
      let q = sb.from("payment_methods").select("*").eq("clinic_id", clinicId).order("name");
      if (onlyActive) q = q.eq("is_active", true);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as PaymentMethod[];
    },
  });
};

/**
 * Opções para o select de Forma de pagamento (value = kind, dedup por kind),
 * com fallback ao enum legado se a clínica não tiver métodos cadastrados.
 */
export const usePaymentMethodOptions = () => {
  const { data: methods = [], isLoading } = usePaymentMethods(true);
  if (isLoading || methods.length === 0) return FALLBACK_PAYMENT_METHODS;
  const seen = new Set<string>();
  const opts: { value: string; label: string }[] = [];
  for (const m of methods) {
    if (seen.has(m.kind)) continue;
    seen.add(m.kind);
    opts.push({ value: m.kind, label: m.name });
  }
  return opts;
};

export const useCreatePaymentMethod = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (values: { name: string; kind: PaymentMethodKind }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { error } = await sb.from("payment_methods").insert({
        clinic_id: profile.clinic_id,
        name: values.name,
        kind: values.kind,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment-methods"] });
      toast.success("Método de pagamento criado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useUpdatePaymentMethod = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; name?: string; kind?: PaymentMethodKind; is_active?: boolean }) => {
      const { error } = await sb
        .from("payment_methods")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payment-methods"] });
      toast.success("Método atualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};
