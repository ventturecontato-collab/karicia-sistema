import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface BirthdayPatient {
  id: string;
  full_name: string;
  phone: string | null;
  photo_url: string | null;
  date_of_birth: string;
  day: number;
}

export interface FrequencyPatient {
  patient_id: string;
  full_name: string;
  phone: string | null;
  photo_url: string | null;
  visit_count: number;
  last_visit: string | null;
}

// RPCs novos ainda não estão nos tipos gerados — cast pontual (padrão do projeto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/** Aniversariantes de um mês (1–12). */
export const useBirthdayPatients = (month: number) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  return useQuery({
    queryKey: ["birthday-patients", clinicId, month],
    queryFn: async (): Promise<BirthdayPatient[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb.rpc("get_birthday_patients", {
        p_clinic_id: clinicId,
        p_month: month,
      });
      if (error) throw error;
      return (data ?? []) as BirthdayPatient[];
    },
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
  });
};

/** Frequência de atendimentos num período (default: mês corrente). */
export const usePatientFrequency = (start?: Date, end?: Date) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const s = start ?? startOfMonth(new Date());
  const e = end ?? endOfMonth(new Date());
  return useQuery({
    queryKey: ["patient-frequency", clinicId, s.toISOString(), e.toISOString()],
    queryFn: async (): Promise<FrequencyPatient[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb.rpc("get_patient_frequency", {
        p_clinic_id: clinicId,
        p_start: s.toISOString(),
        p_end: e.toISOString(),
      });
      if (error) throw error;
      return (data ?? []).map((r: FrequencyPatient) => ({
        ...r,
        visit_count: Number(r.visit_count ?? 0),
      })) as FrequencyPatient[];
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });
};
