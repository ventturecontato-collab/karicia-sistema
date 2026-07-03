import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { Pipeline } from "@/types/pipeline";

export const usePipelines = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["pipelines", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("pipelines")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data || []) as Pipeline[];
    },
    enabled: !!clinicId,
  });
};

export const useDefaultPipeline = () => {
  const { data: pipelines = [] } = usePipelines();
  return pipelines.find((p) => p.is_default) ?? pipelines[0] ?? null;
};

export const useCreatePipeline = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useMutation({
    mutationFn: async (input: { name: string; description?: string; color?: string }) => {
      if (!clinicId) throw new Error("Sem clinica");

      const { data, error } = await supabase.rpc("create_pipeline_with_default_stages", {
        p_clinic_id: clinicId,
        p_name: input.name.trim(),
        p_description: input.description?.trim() || null,
        p_color: input.color || "#3b82f6",
      });
      if (error) throw error;

      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipelines"] });
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
      toast.success("Pipeline criado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useUpdatePipeline = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      name,
      description,
      color,
    }: {
      id: string;
      name?: string;
      description?: string | null;
      color?: string;
    }) => {
      const payload: Record<string, unknown> = {};
      if (name !== undefined) payload.name = name.trim();
      if (description !== undefined) payload.description = description?.trim() || null;
      if (color !== undefined) payload.color = color;

      const { error } = await supabase.from("pipelines").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipelines"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDeletePipeline = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useMutation({
    mutationFn: async (id: string) => {
      if (!clinicId) throw new Error("Sem clinica");

      const { data: pipeline, error: fetchErr } = await supabase
        .from("pipelines")
        .select("is_default")
        .eq("id", id)
        .single();
      if (fetchErr) throw fetchErr;
      if (pipeline?.is_default) throw new Error("Nao e possivel excluir o pipeline padrao");

      const { count, error: countErr } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("pipeline_id", id);
      if (countErr) throw countErr;
      if ((count ?? 0) > 0) {
        throw new Error(`Pipeline tem ${count} lead(s). Mova-os antes de excluir.`);
      }

      const { error } = await supabase.from("pipelines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipelines"] });
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
      toast.success("Pipeline excluido!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
