import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface ClinicPreferences {
  /** Código ISO da moeda (BRL, USD, EUR). */
  currency: string;
}

export const DEFAULT_PREFERENCES: ClinicPreferences = {
  currency: "BRL",
};

const clinicIdOf = (p: { active_clinic_id?: string | null; clinic_id?: string | null } | null | undefined) =>
  p?.active_clinic_id || p?.clinic_id || null;

function parsePreferences(settings: unknown): ClinicPreferences {
  const prefs = ((settings as Record<string, unknown> | null)?.preferences ??
    {}) as Partial<ClinicPreferences>;
  return {
    currency: typeof prefs.currency === "string" ? prefs.currency : DEFAULT_PREFERENCES.currency,
  };
}

/** Lê as preferências da clínica (clinics.settings.preferences). */
export const useClinicPreferences = () => {
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useQuery({
    queryKey: ["clinic-preferences", clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    placeholderData: DEFAULT_PREFERENCES,
    queryFn: async (): Promise<ClinicPreferences> => {
      if (!clinicId) return DEFAULT_PREFERENCES;
      const { data, error } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (error) throw error;
      return parsePreferences(data?.settings);
    },
  });
};

/** Atualiza as preferências por merge raso, preservando outras chaves (agenda etc.). */
export const useUpdateClinicPreferences = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useMutation({
    mutationFn: async (patch: Partial<ClinicPreferences>) => {
      if (!clinicId) throw new Error("Sem clínica ativa");
      const { data: current, error: readErr } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (readErr) throw readErr;
      const settings = (current?.settings as Record<string, unknown>) ?? {};
      const preferences = { ...parsePreferences(settings), ...patch };
      const { error } = await supabase
        .from("clinics")
        .update({ settings: { ...settings, preferences } })
        .eq("id", clinicId);
      if (error) throw error;
      return preferences;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clinic-preferences"] });
      toast.success("Preferências salvas");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};
