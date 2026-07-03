import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { LeadRow, LeadFilters } from "@/hooks/useLeads";
import { useState, useEffect } from "react";

// ---------------------------------------------------------------------------
// Cursor-based pagination — mais estável que offset para dados realtime
// ---------------------------------------------------------------------------
interface Cursor {
  lastInteractionAt: string;
  id: string;
}

interface StageLeadsPage {
  data: LeadRow[];
  count: number;
  nextCursor: Cursor | null;
}

const DEFAULT_PAGE_SIZE = 40;

export const useStageLeads = (
  stageName: string,
  filters?: LeadFilters,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
  pipelineId?: string | null,
) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useInfiniteQuery<StageLeadsPage>({
    queryKey: [
      "stage_leads",
      clinicId,
      stageName,
      pipelineId ?? null,
      { source: filters?.source, priority: filters?.priority, assigned_to: filters?.assigned_to },
    ],
    queryFn: async ({ pageParam }) => {
      if (!clinicId) return { data: [], count: 0, nextCursor: null };

      const cursor = pageParam as Cursor | null;

      let query = supabase
        .from("leads")
        .select("*", { count: "exact" })
        .eq("clinic_id", clinicId)
        .eq("stage", stageName)
        .order("last_interaction_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(pageSize);

      if (pipelineId) query = query.eq("pipeline_id", pipelineId);

      // Cursor pagination: busca leads APÓS o último da página anterior
      if (cursor) {
        query = query.or(
          `last_interaction_at.lt.${cursor.lastInteractionAt},` +
          `and(last_interaction_at.eq.${cursor.lastInteractionAt},id.lt.${cursor.id})`
        );
      }

      // Filtros opcionais
      if (filters?.source) query = query.eq("source", filters.source);
      if (filters?.priority) query = query.eq("priority", filters.priority);
      if (filters?.assigned_to) query = query.eq("assigned_to", filters.assigned_to);

      const { data, error, count } = await query;
      if (error) throw error;

      const rows = (data ?? []) as LeadRow[];
      const lastRow = rows[rows.length - 1];
      const nextCursor: Cursor | null =
        rows.length === pageSize && lastRow
          ? { lastInteractionAt: lastRow.last_interaction_at, id: lastRow.id }
          : null;

      return { data: rows, count: count ?? 0, nextCursor };
    },
    initialPageParam: null as Cursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: !!clinicId && enabled,
  });
};

// ---------------------------------------------------------------------------
// Contagem de leads por stage (para headers das colunas do Kanban)
// ---------------------------------------------------------------------------
export const useStageCounts = (pipelineId?: string | null) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["stage_counts", clinicId, pipelineId ?? null],
    queryFn: async () => {
      if (!clinicId) return {} as Record<string, number>;

      const { data, error } = await supabase.rpc("get_stage_counts", {
        p_clinic_id: clinicId,
        p_pipeline_id: pipelineId ?? undefined,
      });
      if (error) throw error;

      const counts: Record<string, number> = {};
      for (const row of data ?? []) {
        counts[row.stage] = Number(row.lead_count);
      }
      return counts;
    },
    enabled: !!clinicId,
    staleTime: 30_000, // contagens podem ter 30s de delay
  });
};

// ---------------------------------------------------------------------------
// Debounce genérico para valores (usado no search)
// ---------------------------------------------------------------------------
export const useDebouncedValue = <T>(value: T, delay = 300): T => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};
