import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { Odontogram, ToothCondition, OdontogramHistoryEntry } from "@/types/dental";

export function useOdontogram(patientId: string | undefined, type: "adult" | "deciduous" = "adult") {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["odontogram", patientId, type],
    queryFn: async () => {
      if (!patientId || !profile?.clinic_id) return null;
      const { data, error } = await supabase.from("odontograms")
        .select("*, tooth_conditions(*)")
        .eq("patient_id", patientId)
        .eq("clinic_id", profile.clinic_id)
        .eq("type", type)
        .maybeSingle();
      if (error) throw error;
      return data as (Odontogram & { tooth_conditions: ToothCondition[] }) | null;
    },
    enabled: !!patientId && !!profile?.clinic_id,
  });
}

export function useCreateOdontogram() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ patientId, type = "adult" }: { patientId: string; type?: "adult" | "deciduous" }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { data, error } = await supabase.from("odontograms")
        .insert({ patient_id: patientId, clinic_id: profile.clinic_id, type })
        .select().single();
      if (error) throw error;
      return data as Odontogram;
    },
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["odontogram", data.patient_id] }); toast.success("Odontograma criado!"); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpsertToothCondition() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ odontogramId, toothNumber, face, condition, material, notes }: {
      odontogramId: string; toothNumber: string; face: string; condition: string; material?: string; notes?: string;
    }) => {
      const { data: existing } = await supabase.from("tooth_conditions")
        .select("id, condition, material").eq("odontogram_id", odontogramId)
        .eq("tooth_number", toothNumber).eq("face", face).maybeSingle();

      await supabase.from("odontogram_history").insert({
        odontogram_id: odontogramId, action: existing ? "update" : "add",
        tooth_number: toothNumber, face,
        old_condition: existing?.condition || null, new_condition: condition,
        old_material: existing?.material || null, new_material: material || null,
        performed_by: user?.id,
      });

      if (condition === "higido" && existing) {
        const { error } = await supabase.from("tooth_conditions").delete().eq("id", existing.id);
        if (error) throw error;
        return null;
      }
      if (existing) {
        const { data, error } = await supabase.from("tooth_conditions")
          .update({ condition, material: material || null, notes: notes || null, created_by: user?.id })
          .eq("id", existing.id).select().single();
        if (error) throw error;
        return data as ToothCondition;
      } else {
        const { data, error } = await supabase.from("tooth_conditions")
          .insert({ odontogram_id: odontogramId, tooth_number: toothNumber, face, condition, material: material || null, notes: notes || null, created_by: user?.id })
          .select().single();
        if (error) throw error;
        return data as ToothCondition;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["odontogram"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemoveToothCondition() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ conditionId, odontogramId, toothNumber, face, oldCondition }: {
      conditionId: string; odontogramId: string; toothNumber: string; face: string; oldCondition: string;
    }) => {
      await supabase.from("odontogram_history").insert({
        odontogram_id: odontogramId, action: "remove", tooth_number: toothNumber, face,
        old_condition: oldCondition, new_condition: null, performed_by: user?.id,
      });
      const { error } = await supabase.from("tooth_conditions").delete().eq("id", conditionId);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["odontogram"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useOdontogramHistory(odontogramId: string | undefined) {
  return useQuery({
    queryKey: ["odontogram_history", odontogramId],
    queryFn: async () => {
      if (!odontogramId) return [];
      const { data, error } = await supabase.from("odontogram_history")
        .select("*").eq("odontogram_id", odontogramId).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data || []) as OdontogramHistoryEntry[];
    },
    enabled: !!odontogramId,
  });
}
