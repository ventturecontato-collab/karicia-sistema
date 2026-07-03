import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { PatientRecall } from "@/types/dental";

export function usePatientRecalls(patientId: string | undefined) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["patient_recalls", patientId],
    queryFn: async () => {
      if (!patientId || !profile?.clinic_id) return [];
      const { data, error } = await supabase.from("patient_recalls")
        .select("*").eq("patient_id", patientId).eq("clinic_id", profile.clinic_id)
        .order("due_date", { ascending: true });
      if (error) throw error;
      return (data || []) as PatientRecall[];
    },
    enabled: !!patientId && !!profile?.clinic_id,
  });
}

export function useCreateRecall() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: { patientId: string; recallType: string; description?: string; dueDate: string; intervalMonths?: number; professionalId?: string; notes?: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { data, error } = await supabase.from("patient_recalls")
        .insert({ patient_id: values.patientId, clinic_id: profile.clinic_id, professional_id: values.professionalId || null, recall_type: values.recallType, description: values.description || null, due_date: values.dueDate, interval_months: values.intervalMonths || 6, notes: values.notes || null })
        .select().single();
      if (error) throw error;
      return data as PatientRecall;
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["patient_recalls", data.patient_id] }); qc.invalidateQueries({ queryKey: ["clinic_pending_recalls"] }); qc.invalidateQueries({ queryKey: ["clinic_recalls_count"] }); toast.success("Recall agendado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateRecallStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, patientId }: { id: string; status: string; patientId: string }) => {
      const { error } = await supabase.from("patient_recalls").update({ status }).eq("id", id);
      if (error) throw error;
      return { patientId };
    },
    onSuccess: ({ patientId }) => { qc.invalidateQueries({ queryKey: ["patient_recalls", patientId] }); qc.invalidateQueries({ queryKey: ["clinic_pending_recalls"] }); qc.invalidateQueries({ queryKey: ["clinic_recalls_count"] }); toast.success("Status do recall atualizado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteRecall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patientId }: { id: string; patientId: string }) => {
      const { error } = await supabase.from("patient_recalls").delete().eq("id", id);
      if (error) throw error;
      return { patientId };
    },
    onSuccess: ({ patientId }) => { qc.invalidateQueries({ queryKey: ["patient_recalls", patientId] }); qc.invalidateQueries({ queryKey: ["clinic_pending_recalls"] }); toast.success("Recall removido!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}
