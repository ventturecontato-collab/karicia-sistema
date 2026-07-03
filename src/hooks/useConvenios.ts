import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface ConvenioCatalog {
  id: string;
  clinic_id: string;
  name: string;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const TABLE = "convenios_catalog";

/** Convênios ATIVOS da clínica (para selects). */
export function useConvenios() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["convenios", profile?.clinic_id],
    queryFn: async () => {
      if (!profile?.clinic_id) return [];
      const { data, error } = await supabase
        .from(TABLE as never)
        .select("*")
        .eq("clinic_id", profile.clinic_id)
        .eq("is_active", true)
        .order("name");
      if (error) return [];
      return (data || []) as unknown as ConvenioCatalog[];
    },
    enabled: !!profile?.clinic_id,
    staleTime: 60_000,
  });
}

/** Gestão: TODOS os convênios da clínica (inclui inativos). */
export function useManageConvenios() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["convenios_manage", profile?.clinic_id],
    queryFn: async () => {
      if (!profile?.clinic_id) return [];
      const { data, error } = await supabase
        .from(TABLE as never)
        .select("*")
        .eq("clinic_id", profile.clinic_id)
        .order("name");
      if (error) throw error;
      return (data || []) as unknown as ConvenioCatalog[];
    },
    enabled: !!profile?.clinic_id,
  });
}

export function useCreateConvenio() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: { name: string; notes?: string | null }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { data, error } = await supabase
        .from(TABLE as never)
        .insert({ clinic_id: profile.clinic_id, name: values.name, notes: values.notes || null } as never)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as ConvenioCatalog;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["convenios"] });
      qc.invalidateQueries({ queryKey: ["convenios_manage"] });
      toast.success("Convênio cadastrado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateConvenio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: {
      id: string;
      name?: string;
      notes?: string | null;
      is_active?: boolean;
    }) => {
      const { error } = await supabase.from(TABLE as never).update(updates as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["convenios"] });
      qc.invalidateQueries({ queryKey: ["convenios_manage"] });
      toast.success("Convênio atualizado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Insere convênios comuns que ainda não existem (ignora duplicados via UNIQUE). */
export function useSeedConvenios() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (names: string[]) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const rows = names.map((name) => ({ clinic_id: profile.clinic_id, name }));
      const { error } = await supabase
        .from(TABLE as never)
        .upsert(rows as never, { onConflict: "clinic_id,name", ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["convenios"] });
      qc.invalidateQueries({ queryKey: ["convenios_manage"] });
      toast.success("Convênios comuns carregados!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
