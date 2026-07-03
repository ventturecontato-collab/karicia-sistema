import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type {
  FacialProtocolRecord,
  FacialProtocolWithPoints,
  FacialProtocolPoint,
  FacialProtocolHistoryEntry,
  FaceViewType,
  InjectionDepth,
  InjectionTechnique,
} from "@/types/aesthetic";

export function useFacialProtocols(patientId: string | undefined) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["facial_protocols", patientId],
    queryFn: async () => {
      if (!patientId || !profile?.clinic_id) return [];
      const clinicId = profile.active_clinic_id || profile.clinic_id;
      const { data, error } = await supabase
        .from("facial_protocols")
        .select("*, facial_protocol_points(*)")
        .eq("patient_id", patientId)
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as FacialProtocolWithPoints[];
    },
    enabled: !!patientId && !!profile?.clinic_id,
  });
}

export function useFacialProtocol(protocolId: string | undefined) {
  return useQuery({
    queryKey: ["facial_protocol", protocolId],
    queryFn: async () => {
      if (!protocolId) return null;
      const { data, error } = await supabase
        .from("facial_protocols")
        .select("*, facial_protocol_points(*)")
        .eq("id", protocolId)
        .maybeSingle();
      if (error) throw error;
      return data as FacialProtocolWithPoints | null;
    },
    enabled: !!protocolId,
  });
}

export function useCreateFacialProtocol() {
  const { profile, user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ patientId, consultationId, protocolType = "application" }: {
      patientId: string;
      consultationId?: string;
      protocolType?: string;
    }) => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");
      const { data, error } = await supabase
        .from("facial_protocols")
        .insert({
          patient_id: patientId,
          clinic_id: clinicId,
          consultation_id: consultationId || null,
          protocol_type: protocolType,
          created_by: user?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data as FacialProtocolRecord;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["facial_protocols", data.patient_id] });
      toast.success("Protocolo facial criado!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAddProtocolPoint() {
  const { user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (point: {
      protocolId: string;
      xPosition: number;
      yPosition: number;
      faceView: FaceViewType;
      productId?: string;
      productName: string;
      dosage: number;
      unit: string;
      depth?: InjectionDepth;
      technique?: InjectionTechnique;
      zone?: string;
      notes?: string;
    }) => {
      const { data, error } = await supabase
        .from("facial_protocol_points")
        .insert({
          protocol_id: point.protocolId,
          x_position: point.xPosition,
          y_position: point.yPosition,
          face_view: point.faceView,
          product_id: point.productId || null,
          product_name: point.productName,
          dosage: point.dosage,
          unit: point.unit,
          depth: point.depth || null,
          technique: point.technique || null,
          zone: point.zone || null,
          notes: point.notes || null,
        })
        .select()
        .single();
      if (error) throw error;

      // History
      await supabase.from("facial_protocol_history").insert({
        protocol_id: point.protocolId,
        action: "add_point",
        point_data: data,
        performed_by: user?.id,
      });

      // Update totals
      await recalcTotals(point.protocolId);

      return data as FacialProtocolPoint;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["facial_protocol", data.protocol_id] });
      qc.invalidateQueries({ queryKey: ["facial_protocols"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateProtocolPoint() {
  const { user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, protocolId, ...updates }: Partial<FacialProtocolPoint> & { id: string; protocolId: string }) => {
      const { data, error } = await supabase
        .from("facial_protocol_points")
        .update({
          ...(updates.dosage !== undefined && { dosage: updates.dosage }),
          ...(updates.unit !== undefined && { unit: updates.unit }),
          ...(updates.depth !== undefined && { depth: updates.depth }),
          ...(updates.technique !== undefined && { technique: updates.technique }),
          ...(updates.zone !== undefined && { zone: updates.zone }),
          ...(updates.notes !== undefined && { notes: updates.notes }),
          ...(updates.product_id !== undefined && { product_id: updates.product_id }),
          ...(updates.product_name !== undefined && { product_name: updates.product_name }),
        })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;

      await supabase.from("facial_protocol_history").insert({
        protocol_id: protocolId,
        action: "update_point",
        point_data: data,
        performed_by: user?.id,
      });

      await recalcTotals(protocolId);

      return data as FacialProtocolPoint;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["facial_protocol", data.protocol_id] });
      qc.invalidateQueries({ queryKey: ["facial_protocols"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemoveProtocolPoint() {
  const { user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, protocolId, pointData }: { id: string; protocolId: string; pointData: Record<string, unknown> }) => {
      await supabase.from("facial_protocol_history").insert({
        protocol_id: protocolId,
        action: "remove_point",
        point_data: pointData as unknown as import("@/integrations/supabase/types").Json,
        performed_by: user?.id,
      });

      const { error } = await supabase.from("facial_protocol_points").delete().eq("id", id);
      if (error) throw error;

      await recalcTotals(protocolId);

      return protocolId;
    },
    onSuccess: (protocolId) => {
      qc.invalidateQueries({ queryKey: ["facial_protocol", protocolId] });
      qc.invalidateQueries({ queryKey: ["facial_protocols"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useFacialProtocolHistory(protocolId: string | undefined) {
  return useQuery({
    queryKey: ["facial_protocol_history", protocolId],
    queryFn: async () => {
      if (!protocolId) return [];
      const { data, error } = await supabase
        .from("facial_protocol_history")
        .select("*")
        .eq("protocol_id", protocolId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data || []) as FacialProtocolHistoryEntry[];
    },
    enabled: !!protocolId,
  });
}

// Helper: recalculate protocol totals from points
async function recalcTotals(protocolId: string) {
  try {
    const { data: points, error: fetchErr } = await supabase
      .from("facial_protocol_points")
      .select("dosage, unit")
      .eq("protocol_id", protocolId);

    if (fetchErr || !points) {
      console.error("[recalcTotals] fetch points failed:", fetchErr);
      return;
    }

    let totalUnits = 0;
    let totalMl = 0;
    for (const p of points) {
      if (p.unit === "U") totalUnits += Number(p.dosage) || 0;
      else totalMl += Number(p.dosage) || 0;
    }

    const { error: updateErr } = await supabase
      .from("facial_protocols")
      .update({ total_units: totalUnits, total_ml: totalMl })
      .eq("id", protocolId);

    if (updateErr) console.error("[recalcTotals] update failed:", updateErr);
  } catch (err) {
    console.error("[recalcTotals] unexpected error:", err);
  }
}
