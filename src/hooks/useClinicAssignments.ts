import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { UserClinicAssignment } from "@/types/clinic";
import { toast } from "sonner";

interface AssignmentWithProfile extends UserClinicAssignment {
  profiles: { full_name: string; email: string; avatar_url: string | null } | null;
}

export function useClinicAssignments(clinicId?: string) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["clinic-assignments", clinicId],
    queryFn: async () => {
      // Sem embed PostgREST: não há FK direta entre user_clinic_assignments e
      // profiles (ambas referenciam auth.users), então buscamos e juntamos aqui.
      let query = supabase.from("user_clinic_assignments").select("*");
      if (clinicId) {
        query = query.eq("clinic_id", clinicId);
      }
      const { data: rows, error } = await query;
      if (error) throw error;

      const assignmentRows = (rows || []) as UserClinicAssignment[];
      const userIds = [...new Set(assignmentRows.map((a) => a.user_id))];

      let profileMap = new Map<string, AssignmentWithProfile["profiles"]>();
      if (userIds.length > 0) {
        const { data: profiles, error: pErr } = await supabase
          .from("profiles")
          .select("user_id, full_name, email, avatar_url")
          .in("user_id", userIds);
        if (pErr) throw pErr;
        profileMap = new Map(
          (profiles || []).map((p) => [
            p.user_id as string,
            { full_name: p.full_name, email: p.email, avatar_url: p.avatar_url },
          ]),
        );
      }

      return assignmentRows.map((a) => ({
        ...a,
        profiles: profileMap.get(a.user_id) ?? null,
      })) as AssignmentWithProfile[];
    },
    enabled: !!user,
  });

  const createAssignment = useMutation({
    mutationFn: async (
      assignment: Omit<UserClinicAssignment, "id" | "created_at" | "updated_at">
    ) => {
      const { data, error } = await supabase
        .from("user_clinic_assignments")
        .insert(assignment)
        .select()
        .single();
      if (error) throw error;
      return data as UserClinicAssignment;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clinic-assignments"] });
      toast.success("Atribuição criada com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao criar atribuição: ${e.message}`),
  });

  const updateAssignment = useMutation({
    mutationFn: async ({
      id,
      ...data
    }: Partial<UserClinicAssignment> & { id: string }) => {
      const { error } = await supabase
        .from("user_clinic_assignments")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clinic-assignments"] });
      toast.success("Atribuição atualizada!");
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar atribuição: ${e.message}`),
  });

  const deleteAssignment = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_clinic_assignments")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clinic-assignments"] });
      toast.success("Atribuição removida!");
    },
    onError: (e: Error) => toast.error(`Erro ao remover atribuição: ${e.message}`),
  });

  return { assignments, isLoading, createAssignment, updateAssignment, deleteAssignment };
}
