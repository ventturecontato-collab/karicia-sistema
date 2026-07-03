import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { DentalProcedureCatalog } from "@/types/dental";

export function useDentalProcedures(category?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["dental_procedures", profile?.clinic_id, category],
    queryFn: async () => {
      if (!profile?.clinic_id) return [];
      let query = supabase.from("dental_procedures_catalog")
        .select("*").eq("clinic_id", profile.clinic_id).eq("is_active", true).order("category").order("name");
      if (category) query = query.eq("category", category);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as DentalProcedureCatalog[];
    },
    enabled: !!profile?.clinic_id,
  });
}

/** Gestão: traz TODOS os procedimentos da clínica (inclui inativos). */
export function useManageDentalProcedures() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["dental_procedures_manage", profile?.clinic_id],
    queryFn: async () => {
      if (!profile?.clinic_id) return [];
      const { data, error } = await supabase
        .from("dental_procedures_catalog")
        .select("*")
        .eq("clinic_id", profile.clinic_id)
        .order("category")
        .order("name");
      if (error) throw error;
      return (data || []) as DentalProcedureCatalog[];
    },
    enabled: !!profile?.clinic_id,
  });
}

export function useUpdateDentalProcedure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: {
      id: string;
      name?: string;
      category?: string | null;
      description?: string | null;
      default_price?: number | null;
      duration_minutes?: number | null;
      is_active?: boolean;
    }) => {
      const { error } = await supabase
        .from("dental_procedures_catalog")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dental_procedures"] });
      qc.invalidateQueries({ queryKey: ["dental_procedures_manage"] });
      toast.success("Procedimento atualizado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateDentalProcedure() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: { name: string; code?: string; category: string; subcategory?: string; description?: string; default_price?: number; duration_minutes?: number; tooth_required?: boolean; face_required?: boolean }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { data, error } = await supabase.from("dental_procedures_catalog")
        .insert({ clinic_id: profile.clinic_id, name: values.name, code: values.code || null, category: values.category, subcategory: values.subcategory || null, description: values.description || null, default_price: values.default_price || 0, duration_minutes: values.duration_minutes || 30, tooth_required: values.tooth_required ?? true, face_required: values.face_required ?? false })
        .select().single();
      if (error) throw error;
      return data as DentalProcedureCatalog;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dental_procedures"] }); qc.invalidateQueries({ queryKey: ["dental_procedures_manage"] }); toast.success("Procedimento cadastrado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useSeedDentalProcedures() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { error } = await supabase.rpc("seed_dental_procedures", { p_clinic_id: profile.clinic_id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dental_procedures"] }); toast.success("Procedimentos padrão carregados!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}
