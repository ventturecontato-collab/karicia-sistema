import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export type QuoteStatus = "rascunho" | "enviado" | "aprovado" | "recusado" | "expirado";

export interface QuoteItem {
  id?: string;
  quote_id?: string;
  procedure_id: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
  sort_order: number;
}

export interface Quote {
  id: string;
  clinic_id: string;
  patient_id: string | null;
  lead_id: string | null;
  title: string;
  status: QuoteStatus;
  discount_percent: number;
  discount_value: number;
  subtotal: number;
  total: number;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // joins
  patient_name?: string | null;
  lead_name?: string | null;
  item_count?: number;
}

export interface NewQuote {
  patient_id?: string | null;
  lead_id?: string | null;
  title: string;
  valid_until?: string | null;
  notes?: string | null;
  discount_percent?: number;
  discount_value?: number;
}

// Tabelas novas ainda não estão nos tipos gerados — cast pontual (padrão do projeto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

export const QUOTE_STATUS_META: Record<QuoteStatus, { label: string; tone: "neutral" | "info" | "success" | "danger" | "warning" }> = {
  rascunho: { label: "Rascunho", tone: "neutral" },
  enviado: { label: "Enviado", tone: "info" },
  aprovado: { label: "Aprovado", tone: "success" },
  recusado: { label: "Recusado", tone: "danger" },
  expirado: { label: "Expirado", tone: "warning" },
};

/** Lista os orçamentos da clínica (com nome do paciente/lead + contagem de itens). */
export const useQuotes = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["quotes", clinicId],
    enabled: !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<Quote[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb
        .from("quotes")
        .select(
          `*, patient:patients(full_name), lead:leads(name), quote_items(id)`,
        )
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as Record<string, unknown>[]).map((q) => {
        const patient = q.patient as { full_name?: string } | null;
        const lead = q.lead as { name?: string } | null;
        const items = q.quote_items as unknown[] | null;
        return {
          ...(q as unknown as Quote),
          patient_name: patient?.full_name ?? null,
          lead_name: lead?.name ?? null,
          item_count: Array.isArray(items) ? items.length : 0,
        };
      });
    },
  });
};

/** Orçamento único + itens (para edição). */
export const useQuote = (id: string | undefined) => {
  return useQuery({
    queryKey: ["quote", id],
    enabled: !!id,
    queryFn: async (): Promise<{ quote: Quote; items: QuoteItem[] } | null> => {
      if (!id) return null;
      const { data: quote, error } = await sb.from("quotes").select("*").eq("id", id).single();
      if (error) throw error;
      const { data: items, error: e2 } = await sb
        .from("quote_items")
        .select("*")
        .eq("quote_id", id)
        .order("sort_order");
      if (e2) throw e2;
      return { quote: quote as Quote, items: (items ?? []) as QuoteItem[] };
    },
  });
};

/** Calcula subtotal/total a partir de itens + desconto. */
export const computeTotals = (
  items: { quantity: number; unit_price: number }[],
  discountPercent = 0,
  discountValue = 0,
) => {
  const subtotal = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0);
  const pctOff = subtotal * (Number(discountPercent) || 0) / 100;
  const total = Math.max(0, subtotal - pctOff - (Number(discountValue) || 0));
  return { subtotal, total };
};

/**
 * Cria/atualiza orçamento + substitui itens (delete+insert) num passo, com
 * subtotal/total recalculados no client. Reusa o padrão de useUpdateOrder.
 */
export const useSaveQuote = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      quote: NewQuote;
      items: QuoteItem[];
    }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { subtotal, total } = computeTotals(
        input.items,
        input.quote.discount_percent,
        input.quote.discount_value,
      );
      const payload = {
        clinic_id: profile.clinic_id,
        patient_id: input.quote.patient_id ?? null,
        lead_id: input.quote.lead_id ?? null,
        title: input.quote.title,
        valid_until: input.quote.valid_until ?? null,
        notes: input.quote.notes ?? null,
        discount_percent: input.quote.discount_percent ?? 0,
        discount_value: input.quote.discount_value ?? 0,
        subtotal,
        total,
      };

      let quoteId = input.id;
      if (quoteId) {
        const { error } = await sb.from("quotes").update(payload).eq("id", quoteId);
        if (error) throw error;
        await sb.from("quote_items").delete().eq("quote_id", quoteId);
      } else {
        const { data, error } = await sb
          .from("quotes")
          .insert({ ...payload, created_by: user?.id ?? null, status: "rascunho" })
          .select("id")
          .single();
        if (error) throw error;
        quoteId = data.id as string;
      }

      if (input.items.length) {
        const rows = input.items.map((it, idx) => ({
          quote_id: quoteId,
          procedure_id: it.procedure_id ?? null,
          description: it.description,
          quantity: it.quantity,
          unit_price: it.unit_price,
          total: (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
          sort_order: idx,
        }));
        const { error } = await sb.from("quote_items").insert(rows);
        if (error) throw error;
      }
      return quoteId;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] });
      qc.invalidateQueries({ queryKey: ["quote"] });
      toast.success("Orçamento salvo");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar orçamento: ${e.message}`),
  });
};

/**
 * Aprova um orçamento e lança a venda no financeiro (receita "pendente" =
 * a receber). Idempotente: não relança se o quote já tem financial_transaction_id.
 * Usa o mesmo caminho de useCreateConsultation (client-side, RLS de gestão).
 */
export const useApproveQuote = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (quote: Quote) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Já lançado? só garante o status.
      if (quote.financial_transaction_id) {
        if (quote.status !== "aprovado") {
          const { error } = await sb.from("quotes").update({ status: "aprovado" }).eq("id", quote.id);
          if (error) throw error;
        }
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      let txnId: string | null = null;

      if (Number(quote.total) > 0) {
        const cliente = quote.patient_name || quote.lead_name || "Cliente";
        // Lançamento via RPC SECURITY DEFINER (permite recepção gerar venda sem
        // RLS de Financeiro; entra em Contas a Receber com status "pendente").
        const { data: newId, error: txErr } = await (
          sb.rpc as unknown as (
            fn: string,
            args: Record<string, unknown>,
          ) => Promise<{ data: string | null; error: { message: string } | null }>
        )("create_sale_transaction", {
          p_clinic_id: profile.clinic_id,
          p_amount: Number(quote.total),
          p_description: `${quote.title} — ${cliente}`,
          p_due_date: quote.valid_until || today,
          p_date: today,
        });
        if (txErr) throw txErr;
        txnId = newId;
      }

      const { error } = await sb
        .from("quotes")
        .update({ status: "aprovado", financial_transaction_id: txnId })
        .eq("id", quote.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] });
      qc.invalidateQueries({ queryKey: ["financial-transactions"] });
      qc.invalidateQueries({ queryKey: ["financial-pending"] });
      qc.invalidateQueries({ queryKey: ["financial-metrics"] });
      toast.success("Orçamento aprovado e lançado no financeiro (a receber)");
    },
    onError: (e: Error) => toast.error(`Erro ao aprovar: ${e.message}`),
  });
};

export const useUpdateQuoteStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: QuoteStatus }) => {
      const { error } = await sb
        .from("quotes")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] });
      toast.success("Status atualizado");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDeleteQuote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb.from("quotes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quotes"] });
      toast.success("Orçamento excluído");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
