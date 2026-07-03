import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface DayHours {
  open: boolean;
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

/** 0 = domingo … 6 = sábado (índice da semana JS). */
export type BusinessHours = DayHours[];

export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export const DEFAULT_BUSINESS_HOURS: BusinessHours = [
  { open: false, start: "08:00", end: "18:00" }, // dom
  { open: true, start: "08:00", end: "18:00" }, // seg
  { open: true, start: "08:00", end: "18:00" }, // ter
  { open: true, start: "08:00", end: "18:00" }, // qua
  { open: true, start: "08:00", end: "18:00" }, // qui
  { open: true, start: "08:00", end: "18:00" }, // sex
  { open: false, start: "08:00", end: "18:00" }, // sáb
];

const clinicIdOf = (p: { active_clinic_id?: string | null; clinic_id?: string | null } | null | undefined) =>
  p?.active_clinic_id || p?.clinic_id || null;

function parseHours(settings: unknown): BusinessHours {
  const raw = (settings as Record<string, unknown> | null)?.businessHours;
  if (!Array.isArray(raw) || raw.length !== 7) return DEFAULT_BUSINESS_HOURS;
  return raw.map((d, i) => {
    const day = (d ?? {}) as Partial<DayHours>;
    return {
      open: typeof day.open === "boolean" ? day.open : DEFAULT_BUSINESS_HOURS[i].open,
      start: typeof day.start === "string" ? day.start : "08:00",
      end: typeof day.end === "string" ? day.end : "18:00",
    };
  });
}

/** Lê os horários de funcionamento da clínica (clinics.settings.businessHours). */
export const useBusinessHours = () => {
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useQuery({
    queryKey: ["business-hours", clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    placeholderData: DEFAULT_BUSINESS_HOURS,
    queryFn: async (): Promise<BusinessHours> => {
      if (!clinicId) return DEFAULT_BUSINESS_HOURS;
      const { data, error } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (error) throw error;
      return parseHours(data?.settings);
    },
  });
};

/** Salva os horários por merge raso, preservando agenda/preferences. */
export const useUpdateBusinessHours = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = clinicIdOf(profile);
  return useMutation({
    mutationFn: async (hours: BusinessHours) => {
      if (!clinicId) throw new Error("Sem clínica ativa");
      const { data: current, error: readErr } = await supabase
        .from("clinics")
        .select("settings")
        .eq("id", clinicId)
        .single();
      if (readErr) throw readErr;
      const settings = (current?.settings as Record<string, unknown>) ?? {};
      const { error } = await supabase
        .from("clinics")
        .update({ settings: { ...settings, businessHours: hours } })
        .eq("id", clinicId);
      if (error) throw error;
      return hours;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["business-hours"] });
      toast.success("Horários salvos");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};
