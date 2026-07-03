import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { AestheticProduct } from "@/types/aesthetic";
import { DEFAULT_PRODUCTS } from "@/types/aesthetic";

export function useAestheticProducts() {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["aesthetic_products", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("aesthetic_products_catalog")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("type")
        .order("name");
      if (error) throw error;
      return (data || []) as AestheticProduct[];
    },
    enabled: !!clinicId,
  });
}

export function useSeedDefaultProducts() {
  const { profile } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");

      // Check if products already exist
      const { count } = await supabase
        .from("aesthetic_products_catalog")
        .select("id", { count: "exact", head: true })
        .eq("clinic_id", clinicId);

      if (count && count > 0) return; // Already seeded

      const rows = DEFAULT_PRODUCTS.map((p) => ({ ...p, clinic_id: clinicId }));
      const { error } = await supabase.from("aesthetic_products_catalog").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aesthetic_products"] });
      toast.success("Produtos padrao adicionados!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateProduct() {
  const { profile } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (product: { name: string; brand?: string; type: string; default_unit: string; default_dosage?: number; lot_tracking?: boolean }) => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");
      const { data, error } = await supabase
        .from("aesthetic_products_catalog")
        .insert({ ...product, clinic_id: clinicId })
        .select()
        .single();
      if (error) throw error;
      return data as AestheticProduct;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aesthetic_products"] });
      toast.success("Produto adicionado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<AestheticProduct> & { id: string }) => {
      const { error } = await supabase
        .from("aesthetic_products_catalog")
        .update(updates)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aesthetic_products"] });
      toast.success("Produto atualizado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("aesthetic_products_catalog")
        .update({ is_active: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["aesthetic_products"] });
      toast.success("Produto removido!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
