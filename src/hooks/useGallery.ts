import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { GalleryPhoto, GalleryFilters } from "@/types/gallery";

export function useGalleryPhotos(filters: GalleryFilters) {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["gallery", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return { data: [] as GalleryPhoto[], count: 0 };

      let query = supabase
        .from("gallery_photos")
        .select("*", { count: "exact" })
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false });

      if (filters.procedureType) {
        query = query.eq("procedure_type", filters.procedureType);
      }
      if (filters.professionalId) {
        query = query.eq("professional_id", filters.professionalId);
      }

      const from = filters.page * filters.pageSize;
      const to = from + filters.pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;
      return { data: (data || []) as GalleryPhoto[], count: count || 0 };
    },
    enabled: !!clinicId,
  });
}

export function usePatientGalleryPhotos(patientId: string | undefined) {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id || profile?.clinic_id;

  return useQuery({
    queryKey: ["gallery_patient", patientId],
    queryFn: async () => {
      if (!patientId || !clinicId) return [];
      const { data, error } = await supabase
        .from("gallery_photos")
        .select("*")
        .eq("patient_id", patientId)
        .eq("clinic_id", clinicId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as GalleryPhoto[];
    },
    enabled: !!patientId && !!clinicId,
  });
}

export function useCreateGalleryPhoto() {
  const { profile, user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (photo: {
      patientId: string;
      professionalId?: string;
      procedureType: string;
      beforeImageUrl: string;
      afterImageUrl: string;
      simulationId?: string;
      consentGiven: boolean;
      description?: string;
      tags?: string[];
      isPublic?: boolean;
      treatmentDate?: string;
      daysAfter?: number;
    }) => {
      const clinicId = profile?.active_clinic_id || profile?.clinic_id;
      if (!clinicId) throw new Error("Sem clinica");

      const { data, error } = await supabase
        .from("gallery_photos")
        .insert({
          clinic_id: clinicId,
          patient_id: photo.patientId,
          professional_id: photo.professionalId || null,
          procedure_type: photo.procedureType,
          before_image_url: photo.beforeImageUrl,
          after_image_url: photo.afterImageUrl,
          simulation_id: photo.simulationId || null,
          consent_given: photo.consentGiven,
          consent_date: photo.consentGiven ? new Date().toISOString() : null,
          description: photo.description || null,
          tags: photo.tags || [],
          is_public: photo.isPublic ?? false,
          treatment_date: photo.treatmentDate || null,
          days_after: photo.daysAfter ?? null,
          created_by: user?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data as GalleryPhoto;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["gallery"] });
      qc.invalidateQueries({ queryKey: ["gallery_patient", data.patient_id] });
      toast.success("Foto adicionada a galeria!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateGalleryPhoto() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<GalleryPhoto> & { id: string }) => {
      const { data, error } = await supabase
        .from("gallery_photos")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as GalleryPhoto;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["gallery"] });
      qc.invalidateQueries({ queryKey: ["gallery_patient", data.patient_id] });
      toast.success("Foto atualizada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteGalleryPhoto() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patientId, beforeImageUrl, afterImageUrl }: {
      id: string;
      patientId: string;
      beforeImageUrl: string;
      afterImageUrl: string;
    }) => {
      // Delete files from storage (best-effort — continue even if fails)
      try {
        await supabase.storage.from("patient-files").remove([beforeImageUrl, afterImageUrl]);
      } catch (storageErr) {
        console.error("[useDeleteGalleryPhoto] Storage cleanup failed:", storageErr);
      }

      const { error } = await supabase.from("gallery_photos").delete().eq("id", id);
      if (error) throw error;
      return patientId;
    },
    onSuccess: (patientId) => {
      qc.invalidateQueries({ queryKey: ["gallery"] });
      qc.invalidateQueries({ queryKey: ["gallery_patient", patientId] });
      toast.success("Foto removida da galeria!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
