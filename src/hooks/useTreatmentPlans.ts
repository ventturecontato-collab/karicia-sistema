import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { TreatmentPlan, TreatmentPlanProcedure, TreatmentPlanStatus } from "@/types/dental";
import type { Database } from "@/integrations/supabase/types";

export function useTreatmentPlans(patientId: string | undefined) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["treatment_plans", patientId],
    queryFn: async () => {
      if (!patientId || !profile?.clinic_id) return [];
      const { data, error } = await supabase.from("treatment_plans")
        .select("*, treatment_plan_procedures(*)").eq("patient_id", patientId)
        .eq("clinic_id", profile.clinic_id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as (TreatmentPlan & { treatment_plan_procedures: TreatmentPlanProcedure[] })[];
    },
    enabled: !!patientId && !!profile?.clinic_id,
  });
}

export function useCreateTreatmentPlan() {
  const { profile, user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: { patientId: string; name: string; description?: string; odontogramId?: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { data, error } = await supabase.from("treatment_plans")
        .insert({ patient_id: values.patientId, clinic_id: profile.clinic_id, professional_id: user?.id, odontogram_id: values.odontogramId || null, name: values.name, description: values.description || null })
        .select().single();
      if (error) throw error;
      return data as TreatmentPlan;
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["treatment_plans", data.patient_id] }); toast.success("Plano de tratamento criado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTreatmentPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<TreatmentPlan> & { id: string }) => {
      const { data, error } = await supabase.from("treatment_plans").update(values).eq("id", id).select().single();
      if (error) throw error;
      return data as TreatmentPlan;
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["treatment_plans", data.patient_id] }); qc.invalidateQueries({ queryKey: ["treatment_plan", data.id] }); toast.success("Plano atualizado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateTreatmentPlanStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, patientId }: { id: string; status: TreatmentPlanStatus; patientId: string }) => {
      const updates: Database["public"]["Tables"]["treatment_plans"]["Update"] = { status };
      if (status === "aprovado") { updates.approved_at = new Date().toISOString(); updates.approved_by_patient = true; }
      else if (status === "em_andamento") { updates.started_at = new Date().toISOString(); }
      else if (status === "concluido") { updates.completed_at = new Date().toISOString(); }
      const { error } = await supabase.from("treatment_plans").update(updates).eq("id", id);
      if (error) throw error;
      return { id, patientId };
    },
    onSuccess: ({ id, patientId }) => { qc.invalidateQueries({ queryKey: ["treatment_plans", patientId] }); qc.invalidateQueries({ queryKey: ["treatment_plan", id] }); toast.success("Status atualizado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRecalculatePlanValues() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ planId, discountPercent = 0, discountValue = 0 }: { planId: string; discountPercent?: number; discountValue?: number }) => {
      const { data: procs } = await supabase.from("treatment_plan_procedures").select("value, status").eq("plan_id", planId);
      const total = (procs || []).filter((p) => p.status !== "cancelado").reduce((sum, p) => sum + (Number(p.value) || 0), 0);
      let discount = discountValue;
      if (discountPercent > 0) discount = total * (discountPercent / 100);
      const finalValue = Math.max(0, total - discount);
      const { error } = await supabase.from("treatment_plans").update({ total_value: total, discount_percent: discountPercent, discount_value: discount, final_value: finalValue }).eq("id", planId);
      if (error) throw error;
      return { planId };
    },
    onSuccess: ({ planId }) => { qc.invalidateQueries({ queryKey: ["treatment_plan", planId] }); qc.invalidateQueries({ queryKey: ["treatment_plans"] }); },
  });
}

export function useAddPlanProcedure() {
  const qc = useQueryClient();
  const recalc = useRecalculatePlanValues();
  return useMutation({
    mutationFn: async (values: { planId: string; procedureId?: string; procedureName: string; toothNumber?: string; toothFace?: string; phase?: number; priority?: string; value?: number; notes?: string }) => {
      const { data, error } = await supabase.from("treatment_plan_procedures")
        .insert({ plan_id: values.planId, procedure_id: values.procedureId || null, procedure_name: values.procedureName, tooth_number: values.toothNumber || null, tooth_face: values.toothFace || null, phase: values.phase || 1, priority: values.priority || "normal", value: values.value || 0, notes: values.notes || null })
        .select().single();
      if (error) throw error;
      return data as TreatmentPlanProcedure;
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["treatment_plan", data.plan_id] }); qc.invalidateQueries({ queryKey: ["treatment_plans"] }); recalc.mutate({ planId: data.plan_id }); toast.success("Procedimento adicionado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateProcedureStatus() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const recalc = useRecalculatePlanValues();
  return useMutation({
    mutationFn: async ({ id, status, planId }: { id: string; status: string; planId: string }) => {
      const updates: Database["public"]["Tables"]["treatment_plan_procedures"]["Update"] = { status };
      if (status === "em_andamento") updates.started_at = new Date().toISOString();
      if (status === "concluido") { updates.completed_at = new Date().toISOString(); updates.completed_by = user?.id; }
      const { error } = await supabase.from("treatment_plan_procedures").update(updates).eq("id", id);
      if (error) throw error;
      return { planId };
    },
    onSuccess: ({ planId }) => { qc.invalidateQueries({ queryKey: ["treatment_plan", planId] }); qc.invalidateQueries({ queryKey: ["treatment_plans"] }); recalc.mutate({ planId }); toast.success("Status do procedimento atualizado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeletePlanProcedure() {
  const qc = useQueryClient();
  const recalc = useRecalculatePlanValues();
  return useMutation({
    mutationFn: async ({ id, planId }: { id: string; planId: string }) => {
      const { error } = await supabase.from("treatment_plan_procedures").delete().eq("id", id);
      if (error) throw error;
      return { planId };
    },
    onSuccess: ({ planId }) => { qc.invalidateQueries({ queryKey: ["treatment_plan", planId] }); qc.invalidateQueries({ queryKey: ["treatment_plans"] }); recalc.mutate({ planId }); toast.success("Procedimento removido!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}
