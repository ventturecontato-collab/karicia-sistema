import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { ConsentTemplate, PatientConsent } from "@/types/consent";

export function useConsentTemplates() {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["consent_templates", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      // Fetch clinic-specific + system defaults (clinic_id is null)
      const { data, error } = await supabase
        .from("consent_templates")
        .select("*")
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .eq("is_active", true)
        .order("title");
      if (error) throw error;
      return (data || []) as ConsentTemplate[];
    },
    enabled: !!clinicId,
  });
}

/**
 * Variante para a tela de GESTÃO de modelos: traz TODOS os templates da clínica
 * (inclusive inativos) + os padrões do sistema, para permitir ativar/desativar
 * nos dois sentidos. O useConsentTemplates (usado no wizard) filtra is_active.
 */
export function useManageConsentTemplates() {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["consent_templates_manage", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("consent_templates")
        .select("*")
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .order("title");
      if (error) throw error;
      return (data || []) as ConsentTemplate[];
    },
    enabled: !!clinicId,
  });
}

export function useCreateConsentTemplate() {
  const { profile, user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (template: { title: string; procedureType?: string; contentHtml: string }) => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");
      const { data, error } = await supabase
        .from("consent_templates")
        .insert({
          clinic_id: clinicId,
          title: template.title,
          procedure_type: template.procedureType || null,
          content_html: template.contentHtml,
          created_by: user?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data as ConsentTemplate;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consent_templates"] });
      qc.invalidateQueries({ queryKey: ["consent_templates_manage"] });
      toast.success("Template criado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateConsentTemplate() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; title?: string; contentHtml?: string; procedureType?: string; isActive?: boolean }) => {
      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) payload.title = updates.title;
      if (updates.contentHtml !== undefined) payload.content_html = updates.contentHtml;
      if (updates.procedureType !== undefined) payload.procedure_type = updates.procedureType;
      if (updates.isActive !== undefined) payload.is_active = updates.isActive;

      const { error } = await supabase.from("consent_templates").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consent_templates"] });
      qc.invalidateQueries({ queryKey: ["consent_templates_manage"] });
      toast.success("Template atualizado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function usePatientConsents(patientId: string | undefined) {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["patient_consents", patientId, clinicId],
    queryFn: async () => {
      if (!patientId || !clinicId) return [];
      const { data, error } = await supabase
        .from("patient_consents")
        .select("*")
        .eq("patient_id", patientId)
        .eq("clinic_id", clinicId)
        .order("signed_at", { ascending: false });
      if (error) throw error;
      return (data || []) as PatientConsent[];
    },
    enabled: !!patientId && !!clinicId,
  });
}

export function useCreatePatientConsent() {
  const { profile } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (consent: {
      patientId: string;
      templateId?: string;
      consultationId?: string;
      professionalId?: string;
      renderedContentHtml: string;
      signatureImageUrl: string;
      witnessName?: string;
      pdfUrl?: string;
    }) => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");

      const { data, error } = await supabase
        .from("patient_consents")
        .insert({
          patient_id: consent.patientId,
          clinic_id: clinicId,
          template_id: consent.templateId || null,
          consultation_id: consent.consultationId || null,
          professional_id: consent.professionalId || null,
          rendered_content_html: consent.renderedContentHtml,
          signature_image_url: consent.signatureImageUrl,
          witness_name: consent.witnessName || null,
          pdf_url: consent.pdfUrl || null,
          ip_address: null,
          user_agent: navigator.userAgent,
        })
        .select()
        .single();
      if (error) throw error;
      return data as PatientConsent;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["patient_consents", data.patient_id] });
      toast.success("Consentimento assinado e salvo!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRevokeConsent() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patientId, reason }: { id: string; patientId: string; reason: string }) => {
      const { error } = await supabase
        .from("patient_consents")
        .update({ revoked_at: new Date().toISOString(), revoked_reason: reason })
        .eq("id", id);
      if (error) throw error;
      return patientId;
    },
    onSuccess: (patientId) => {
      qc.invalidateQueries({ queryKey: ["patient_consents", patientId] });
      toast.success("Consentimento revogado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
