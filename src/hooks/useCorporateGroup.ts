import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { CorporateGroup } from "@/types/clinic";
import { toast } from "sonner";

export function useCorporateGroup() {
  const { user, clinicId } = useAuth();
  const qc = useQueryClient();

  // Derive corporate_group_id from the user's current clinic
  const { data: corpGroupId } = useQuery({
    queryKey: ["clinic-corp-group-id", clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clinics")
        .select("corporate_group_id")
        .eq("id", clinicId!)
        .single();
      if (error) throw error;
      return (data?.corporate_group_id as string) ?? null;
    },
    enabled: !!clinicId,
  });

  const { data: group = null, isLoading } = useQuery({
    queryKey: ["corporate-group", corpGroupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("corporate_groups")
        .select("*")
        .eq("id", corpGroupId!)
        .single();
      if (error) throw error;
      return data as CorporateGroup;
    },
    enabled: !!corpGroupId,
  });

  const updateGroup = useMutation({
    mutationFn: async ({
      id,
      ...data
    }: Partial<CorporateGroup> & { id: string }) => {
      const { error } = await supabase
        .from("corporate_groups")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["corporate-group"] });
      toast.success("Grupo corporativo atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar grupo: ${e.message}`),
  });

  const createGroup = useMutation({
    mutationFn: async (
      group: Omit<CorporateGroup, "id" | "created_at" | "updated_at">
    ) => {
      const { data, error } = await supabase
        .from("corporate_groups")
        .insert(group)
        .select()
        .single();
      if (error) throw error;

      // Link the user's current clinic to the new corporate group
      if (clinicId) {
        const { error: linkError } = await supabase
          .from("clinics")
          .update({ corporate_group_id: data.id })
          .eq("id", clinicId);
        if (linkError) throw linkError;
      }

      return data as CorporateGroup;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["corporate-group"] });
      qc.invalidateQueries({ queryKey: ["clinic-corp-group-id"] });
      toast.success("Grupo corporativo criado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao criar grupo: ${e.message}`),
  });

  return { group, isLoading, updateGroup, createGroup };
}
