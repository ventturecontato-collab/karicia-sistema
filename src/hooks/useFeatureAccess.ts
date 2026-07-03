import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCorporate } from "@/hooks/useCorporateAuth";
import { FEATURE_BY_SLUG, roleAllows } from "@/config/features";
import type { AppRole } from "@/types/clinic";
import { toast } from "sonner";

type OverrideMap = Record<string, boolean>;

async function fetchOverrides(userId: string, clinicId: string): Promise<OverrideMap> {
  const { data, error } = await supabase
    .from("user_feature_access")
    .select("feature_key, enabled")
    .eq("user_id", userId)
    .eq("clinic_id", clinicId);
  // Tabela pode não existir ainda / sem permissão → sem overrides (presets valem).
  if (error) return {};
  const map: OverrideMap = {};
  for (const row of (data ?? []) as { feature_key: string; enabled: boolean }[]) {
    map[row.feature_key] = row.enabled;
  }
  return map;
}

/** Resolve canAccess(key) combinando override (se houver) com o preset do papel. */
function buildResolver(overrides: OverrideMap, effectiveRoles: AppRole[]) {
  const moduleAccess = (slug: string): boolean => {
    const k = `mod:${slug}`;
    if (k in overrides) return overrides[k];
    const mod = FEATURE_BY_SLUG[slug];
    return mod ? roleAllows(mod.defaultRoles, effectiveRoles) : true;
  };

  return (key: string): boolean => {
    if (key.startsWith("mod:")) return moduleAccess(key.slice(4));
    if (key.startsWith("sub:")) {
      const slug = key.slice(4).split("/")[0];
      if (!moduleAccess(slug)) return false; // módulo desligado esconde as subsessões
      if (key in overrides) return overrides[key];
      return true; // subsessão herda o módulo (ligada) quando não tem override
    }
    return true;
  };
}

/** Acesso do usuário LOGADO na clínica ativa (gating de navegação/rotas). */
export function useFeatureAccess() {
  const { user, profile, roles } = useAuth();
  const { activeClinic, activeClinicRoles } = useCorporate();
  const clinicId = activeClinic?.id ?? profile?.clinic_id ?? null;
  const effectiveRoles: AppRole[] = activeClinicRoles.length > 0 ? activeClinicRoles : roles;

  const { data: overrides = {} } = useQuery({
    queryKey: ["feature-access", user?.id, clinicId],
    queryFn: () => fetchOverrides(user!.id, clinicId!),
    enabled: !!user && !!clinicId,
    staleTime: 60_000,
  });

  const canAccess = useMemo(
    () => buildResolver(overrides, effectiveRoles),
    [overrides, effectiveRoles],
  );

  return { canAccess, overrides, effectiveRoles, clinicId };
}

/**
 * Gerência dos overrides de OUTRO usuário (tela de Acessos do gestor).
 * setOverride(key, enabled) grava; setOverride(key, null) volta ao padrão (apaga).
 */
export function useManageUserFeatures(targetUserId?: string, clinicId?: string) {
  const qc = useQueryClient();
  const enabled = !!targetUserId && !!clinicId;
  const queryKey = ["feature-access-manage", targetUserId, clinicId];

  const { data: overrides = {}, isLoading } = useQuery({
    queryKey,
    queryFn: () => fetchOverrides(targetUserId!, clinicId!),
    enabled,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey });
    qc.invalidateQueries({ queryKey: ["feature-access"] });
  };

  const setOverride = useMutation({
    mutationFn: async ({ key, enabled: en }: { key: string; enabled: boolean | null }) => {
      if (!targetUserId || !clinicId) throw new Error("Usuário/clínica ausente");
      if (en === null) {
        const { error } = await supabase
          .from("user_feature_access")
          .delete()
          .eq("user_id", targetUserId)
          .eq("clinic_id", clinicId)
          .eq("feature_key", key);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("user_feature_access")
          .upsert(
            { user_id: targetUserId, clinic_id: clinicId, feature_key: key, enabled: en },
            { onConflict: "user_id,clinic_id,feature_key" },
          );
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(`Erro ao salvar acesso: ${e.message}`),
  });

  const resetAll = useMutation({
    mutationFn: async () => {
      if (!targetUserId || !clinicId) throw new Error("Usuário/clínica ausente");
      const { error } = await supabase
        .from("user_feature_access")
        .delete()
        .eq("user_id", targetUserId)
        .eq("clinic_id", clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Acessos restaurados para o padrão do papel.");
    },
    onError: (e: Error) => toast.error(`Erro ao restaurar: ${e.message}`),
  });

  return { overrides, isLoading, setOverride, resetAll };
}
