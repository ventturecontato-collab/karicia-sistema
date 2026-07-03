import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface PrescriptionMedication {
  name: string;
  dosage?: string;
  route?: string;
  frequency?: string;
  duration?: string;
  notes?: string;
}

export interface ClinicPrescription {
  id: string;
  created_at: string;
  status: string;
  general_notes: string | null;
  pdf_url: string | null;
  patient_id: string | null;
  professional_id: string | null;
  medications: PrescriptionMedication[];
  patient: { full_name: string; cpf: string | null; date_of_birth: string | null } | null;
  professional: { name: string; specialty: string | null } | null;
}

export interface PrescriptionFilters {
  search?: string;
  professionalId?: string;
  dateFrom?: string;
  dateTo?: string;
}

/**
 * Lista de prescrições de TODA a clínica (cross-paciente), com join de paciente
 * e profissional. Scopada por clinic_id (RLS protege). Filtros de data e busca
 * são client-side; o de profissional vai no servidor.
 */
export const useClinicPrescriptions = (filters?: PrescriptionFilters) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["clinic-prescriptions", clinicId, filters],
    enabled: !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<ClinicPrescription[]> => {
      if (!clinicId) return [];

      let query = supabase
        .from("prescriptions")
        .select(
          `id, created_at, status, general_notes, pdf_url, patient_id, professional_id, medications,
           patient:patients(full_name, cpf, date_of_birth),
           professional:professionals(name, specialty)`,
        )
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false });

      if (filters?.professionalId) query = query.eq("professional_id", filters.professionalId);

      const { data, error } = await query;
      if (error) throw error;

      // Typegen tem um quirk no FK de professional; o join resolve em runtime.
      let rows = ((data ?? []) as unknown as ClinicPrescription[]).map((r) => ({
        ...r,
        medications: Array.isArray(r.medications) ? r.medications : [],
      }));

      if (filters?.dateFrom) {
        const from = new Date(filters.dateFrom);
        rows = rows.filter((r) => new Date(r.created_at) >= from);
      }
      if (filters?.dateTo) {
        const to = new Date(filters.dateTo + "T23:59:59");
        rows = rows.filter((r) => new Date(r.created_at) <= to);
      }
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.patient?.full_name?.toLowerCase().includes(s) ||
            r.professional?.name?.toLowerCase().includes(s),
        );
      }

      return rows;
    },
  });
};
