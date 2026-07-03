import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface FinancialCategory {
  id: string;
  clinic_id: string;
  name: string;
  type: "receita" | "despesa";
  color_hex: string;
  icon_name: string;
  is_default: boolean;
  is_active: boolean;
  keywords: string[];
  created_at: string;
  updated_at: string;
}

export function useCategories() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const clinicId = profile?.clinic_id;

  const categoriesQuery = useQuery({
    queryKey: ["financial-cats", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("financial_categories")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("is_default", { ascending: false })
        .order("name");
      if (error) throw error;
      return (data || []) as unknown as FinancialCategory[];
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  const categories = categoriesQuery.data || [];

  const activeCategories = (type: "receita" | "despesa") =>
    categories.filter((c) => c.is_active && c.type === type);

  const getCategoryByName = (name: string, type?: string) =>
    categories.find((c) => c.name === name && (!type || c.type === type));

  const createCategory = useMutation({
    mutationFn: async (cat: Omit<FinancialCategory, "id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("financial_categories")
        .insert(cat)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-cats"] }),
  });

  const updateCategory = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<FinancialCategory> & { id: string }) => {
      const { data, error } = await supabase
        .from("financial_categories")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-cats"] }),
  });

  const deleteCategory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("financial_categories")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial-cats"] }),
  });

  const countUsage = async (categoryName: string): Promise<number> => {
    if (!clinicId) return 0;
    const { count } = await supabase
      .from("financial_transactions")
      .select("id", { count: "exact", head: true })
      .eq("clinic_id", clinicId)
      .eq("category", categoryName);
    return count || 0;
  };

  const reassignAndDelete = async (oldName: string, newName: string, catId: string) => {
    if (!clinicId) return;
    const { error: updateError } = await supabase
      .from("financial_transactions")
      .update({ category: newName })
      .eq("clinic_id", clinicId)
      .eq("category", oldName);
    if (updateError) throw updateError;

    const { error: deleteError } = await supabase
      .from("financial_categories")
      .delete()
      .eq("id", catId);
    if (deleteError) throw deleteError;

    queryClient.invalidateQueries({ queryKey: ["financial-cats"] });
    queryClient.invalidateQueries({ queryKey: ["financial-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["financial-categories"] });
  };

  const suggestCategory = (description: string, type: "receita" | "despesa"): FinancialCategory[] => {
    if (!description || description.length < 2) return [];
    const desc = description.toLowerCase();
    const active = activeCategories(type);

    const scored = active
      .map((cat) => {
        let score = 0;
        cat.keywords.forEach((kw) => {
          if (desc.includes(kw.toLowerCase())) score += 1;
        });
        if (desc.includes(cat.name.toLowerCase())) score += 2;
        return { cat, score };
      })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, 3).map((s) => s.cat);
  };

  return {
    categories,
    categoriesLoading: categoriesQuery.isLoading,
    activeCategories,
    getCategoryByName,
    createCategory,
    updateCategory,
    deleteCategory,
    countUsage,
    reassignAndDelete,
    suggestCategory,
    clinicId,
  };
}
