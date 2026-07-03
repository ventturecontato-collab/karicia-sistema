import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type ConsentStatus = "assinado" | "revogado";

export interface ClinicConsent {
  id: string;
  patient_id: string;
  template_id: string | null;
  professional_id: string | null;
  signed_at: string;
  revoked_at: string | null;
  revoked_reason: string | null;
  witness_name: string | null;
  pdf_url: string | null;
  status: ConsentStatus;
  patient_name: string | null;
  patient_cpf: string | null;
  template_title: string | null;
  professional_name: string | null;
}

// Joins aninhados ainda não tipados nos tipos gerados aqui.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/**
 * Lista de consentimentos de TODA a clínica (CliniDocs). Read-only:
 * patient_consents scopado por clinic_id (RLS de SELECT por membro já existe),
 * com join de paciente, modelo e profissional. Status é derivado de revoked_at.
 */
export const useClinicConsents = (enabled = true) => {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["clinic-consents", clinicId],
    enabled: enabled && !!clinicId,
    staleTime: 30_000,
    queryFn: async (): Promise<ClinicConsent[]> => {
      if (!clinicId) return [];
      const { data, error } = await sb
        .from("patient_consents")
        .select(
          `id, patient_id, template_id, professional_id, signed_at, revoked_at, revoked_reason,
           witness_name, pdf_url,
           patient:patients(full_name, cpf),
           template:consent_templates(title),
           professional:professionals(name)`,
        )
        .eq("clinic_id", clinicId)
        .order("signed_at", { ascending: false });
      if (error) throw error;

      return ((data ?? []) as Record<string, unknown>[]).map((r) => {
        const patient = r.patient as { full_name?: string; cpf?: string } | null;
        const template = r.template as { title?: string } | null;
        const professional = r.professional as { name?: string } | null;
        return {
          id: r.id as string,
          patient_id: r.patient_id as string,
          template_id: (r.template_id as string) ?? null,
          professional_id: (r.professional_id as string) ?? null,
          signed_at: r.signed_at as string,
          revoked_at: (r.revoked_at as string) ?? null,
          revoked_reason: (r.revoked_reason as string) ?? null,
          witness_name: (r.witness_name as string) ?? null,
          pdf_url: (r.pdf_url as string) ?? null,
          status: r.revoked_at ? "revogado" : "assinado",
          patient_name: patient?.full_name ?? null,
          patient_cpf: patient?.cpf ?? null,
          template_title: template?.title ?? null,
          professional_name: professional?.name ?? null,
        };
      });
    },
  });
};
