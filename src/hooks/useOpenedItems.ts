import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type OpenedItemStatus = "em_uso" | "finalizado" | "descartado";

export interface OpenedItem {
  id: string;
  clinic_id: string;
  item_id: string;
  opened_at: string;
  opened_by: string | null;
  expires_at: string | null;
  status: OpenedItemStatus;
  lot_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  item?: { name: string; unit: string | null } | null;
}

export interface NewOpenedItem {
  item_id: string;
  opened_at: string;
  expires_at?: string | null;
  lot_number?: string | null;
  notes?: string | null;
}

// Tabela nova ainda não está nos tipos gerados — cast pontual (padrão do projeto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/** Lista os itens abertos da clínica (mais recente primeiro), com nome do produto. */
export const useOpenedItems = (enabled = true) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["opened-items", clinicId],
    enabled: enabled && !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<OpenedItem[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb
        .from("inventory_opened_items")
        .select("*, item:inventory_items(name, unit)")
        .eq("clinic_id", clinicId)
        .order("opened_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as OpenedItem[];
    },
  });
};

/** Marca um item como aberto (em uso). */
export const useOpenItem = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  return useMutation({
    mutationFn: async (values: NewOpenedItem) => {
      if (!profile?.clinic_id) throw new Error("Clínica não encontrada");
      const { error } = await sb.from("inventory_opened_items").insert({
        clinic_id: profile.clinic_id,
        item_id: values.item_id,
        opened_at: values.opened_at,
        opened_by: user?.id ?? null,
        expires_at: values.expires_at || null,
        lot_number: values.lot_number || null,
        notes: values.notes || null,
        status: "em_uso",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opened-items"] });
      toast.success("Item marcado como aberto");
    },
    onError: (e: Error) => toast.error(`Erro ao abrir item: ${e.message}`),
  });
};

/** Finaliza ou descarta um item aberto. */
export const useUpdateOpenedItemStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OpenedItemStatus }) => {
      const { error } = await sb
        .from("inventory_opened_items")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, { status }) => {
      qc.invalidateQueries({ queryKey: ["opened-items"] });
      toast.success(status === "finalizado" ? "Item finalizado" : "Item descartado");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
