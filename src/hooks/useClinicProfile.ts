import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface ClinicProfile {
  id: string;
  name: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
}

export type ClinicProfilePatch = Omit<ClinicProfile, "id">;

const clinicIdOf = (p: { active_clinic_id?: string | null; clinic_id?: string | null } | null | undefined) =>
  p?.active_clinic_id || p?.clinic_id || null;

/** Lê os dados cadastrais da clínica ativa (aba Dados da clínica). */
export const useClinicProfile = () => {
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useQuery({
    queryKey: ["clinic-profile", clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ClinicProfile | null> => {
      if (!clinicId) return null;
      const { data, error } = await supabase
        .from("clinics")
        .select("id, name, cnpj, phone, email, address, city, state")
        .eq("id", clinicId)
        .single();
      if (error) throw error;
      return data as ClinicProfile;
    },
  });
};

/** Atualiza os dados cadastrais (policy "Gestao can update clinic" já existe). */
export const useUpdateClinicProfile = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useMutation({
    mutationFn: async (patch: Partial<ClinicProfilePatch>) => {
      if (!clinicId) throw new Error("Sem clínica ativa");
      const { error } = await supabase.from("clinics").update(patch).eq("id", clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clinic-profile"] });
      toast.success("Dados da clínica salvos");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};
