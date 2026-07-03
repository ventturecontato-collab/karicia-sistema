import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

/** Configurações da agenda persistidas em clinics.settings.agenda (JSONB). */
export interface AgendaSettings {
  /** Intervalo do grid de horários / time picker, em minutos. */
  slotInterval: 15 | 30 | 60;
  /** Primeiro dia da semana — 0 = domingo, 1 = segunda (date-fns weekStartsOn). */
  weekStartsOn: 0 | 1;
}

export const DEFAULT_AGENDA_SETTINGS: AgendaSettings = {
  slotInterval: 15,
  weekStartsOn: 1,
};

function parseAgenda(settings: unknown): AgendaSettings {
  const agenda = ((settings as Record<string, unknown> | null)?.agenda ??
    {}) as Partial<AgendaSettings>;
  const slot = Number(agenda.slotInterval);
  const wstart = Number(agenda.weekStartsOn);
  return {
    slotInterval: ([15, 30, 60] as number[]).includes(slot)
      ? (slot as AgendaSettings["slotInterval"])
      : DEFAULT_AGENDA_SETTINGS.slotInterval,
    weekStartsOn: wstart === 0 ? 0 : 1,
  };
}

/** Lê as configs da agenda (com fallback para os defaults atuais). */
export const useAgendaSettings = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["agenda-settings", clinicId],
    queryFn: async (): Promise<AgendaSettings> => {
      if (!clinicId) return DEFAULT_AGENDA_SETTINGS;
      const { data, error } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (error) throw error;
      return parseAgenda(data?.settings);
    },
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    // Sempre tem um valor utilizável mesmo enquanto carrega
    placeholderData: DEFAULT_AGENDA_SETTINGS,
  });
};

export const useUpdateAgendaSettings = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useMutation({
    mutationFn: async (patch: Partial<AgendaSettings>) => {
      if (!clinicId) throw new Error("Sem clínica ativa");
      // Lê settings atual e faz merge raso preservando outras chaves.
      const { data: current, error: readErr } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (readErr) throw readErr;
      const settings = (current?.settings as Record<string, unknown>) ?? {};
      const agenda = { ...parseAgenda(settings), ...patch };
      const { error } = await supabase
        .from("clinics")
        .update({ settings: { ...settings, agenda } })
        .eq("id", clinicId);
      if (error) throw error;
      return agenda;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agenda-settings"] });
      toast.success("Configurações da agenda salvas");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};
