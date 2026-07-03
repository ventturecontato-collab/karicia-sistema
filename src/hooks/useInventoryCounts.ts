import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type CountStatus = "aberta" | "finalizada";

export interface InventoryCount {
  id: string;
  clinic_id: string;
  created_by: string | null;
  status: CountStatus;
  notes: string | null;
  started_at: string;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  item_count?: number;
}

export interface InventoryCountItem {
  id: string;
  count_id: string;
  item_id: string;
  expected_qty: number;
  counted_qty: number | null;
  item?: { name: string; unit: string | null; sku: string | null } | null;
}

// Tabelas novas ainda não estão nos tipos gerados — cast pontual (padrão do projeto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/** Lista as sessões de contagem da clínica (mais recente primeiro). */
export const useInventoryCounts = (enabled = true) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["inventory-counts", clinicId],
    enabled: enabled && !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<InventoryCount[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb
        .from("inventory_counts")
        .select("*, inventory_count_items(count:id)")
        .eq("clinic_id", clinicId)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((c: InventoryCount & { inventory_count_items?: unknown[] }) => ({
        ...c,
        item_count: Array.isArray(c.inventory_count_items) ? c.inventory_count_items.length : 0,
      })) as InventoryCount[];
    },
  });
};

/** Itens de uma sessão de contagem, com nome/unidade do produto. */
export const useCountItems = (countId: string | undefined) => {
  return useQuery({
    queryKey: ["inventory-count-items", countId],
    enabled: !!countId,
    queryFn: async (): Promise<InventoryCountItem[]> => {
      if (!countId) return [];
      const { data, error } = await sb
        .from("inventory_count_items")
        .select("*, item:inventory_items(name, unit, sku)")
        .eq("count_id", countId);
      if (error) throw error;
      return (data ?? []) as InventoryCountItem[];
    },
  });
};

/**
 * Cria uma sessão de contagem, capturando o saldo atual de cada item como
 * `expected_qty` (foto do momento). Recebe a lista de itens da clínica.
 */
export const useCreateCount = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  return useMutation({
    mutationFn: async (items: { id: string; quantity: number }[]) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");
      const { data: count, error } = await sb
        .from("inventory_counts")
        .insert({ clinic_id: profile.clinic_id, created_by: user?.id ?? null, status: "aberta" })
        .select()
        .single();
      if (error) throw error;

      if (items.length) {
        const rows = items.map((i) => ({
          count_id: count.id,
          item_id: i.id,
          expected_qty: i.quantity,
          counted_qty: null,
        }));
        const { error: itemsErr } = await sb.from("inventory_count_items").insert(rows);
        if (itemsErr) throw itemsErr;
      }
      return count as InventoryCount;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory-counts"] });
      toast.success("Contagem iniciada");
    },
    onError: (e: Error) => toast.error(`Erro ao iniciar contagem: ${e.message}`),
  });
};

/** Salva a quantidade contada de um item. */
export const useSaveCountItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, counted_qty }: { id: string; counted_qty: number | null }) => {
      const { error } = await sb
        .from("inventory_count_items")
        .update({ counted_qty })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      // Atualiza só os itens da sessão; sem toast (edição inline frequente).
      qc.invalidateQueries({ queryKey: ["inventory-count-items"] });
    },
    onError: (e: Error) => toast.error(`Erro ao salvar contagem: ${e.message}`),
  });
};

/** Marca a sessão como finalizada. */
export const useFinishCount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (countId: string) => {
      const { error } = await sb
        .from("inventory_counts")
        .update({ status: "finalizada", finished_at: new Date().toISOString() })
        .eq("id", countId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["inventory-counts"] });
      toast.success("Contagem finalizada");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
