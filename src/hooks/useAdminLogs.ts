import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// =========== Audit logs ===========

export interface AuditLogRow {
  id: string;
  user_id: string | null;
  user_email: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AuditLogsFilters {
  search?: string; // by user_email
  action?: string;
  entityType?: string;
  page?: number;
  pageSize?: number;
}

export const useAuditLogs = (filters: AuditLogsFilters = {}) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<{ data: AuditLogRow[]; count: number }>({
    queryKey: ["admin-audit-logs", filters],
    enabled,
    staleTime: 15 * 1000,
    queryFn: async () => {
      const page = filters.page ?? 0;
      const pageSize = filters.pageSize ?? 50;

      let query = supabase
        .from("audit_logs")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      if (filters.action && filters.action !== "all") {
        query = query.eq("action", filters.action);
      }
      if (filters.entityType && filters.entityType !== "all") {
        query = query.eq("entity_type", filters.entityType);
      }
      if (filters.search && filters.search.trim().length > 0) {
        const term = `%${filters.search.trim()}%`;
        query = query.ilike("user_email", term);
      }

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      return {
        data: (data || []) as AuditLogRow[],
        count: count ?? (data?.length ?? 0),
      };
    },
  });
};

// =========== Error logs ===========

export interface ErrorLogRow {
  id: string;
  level: "error" | "warning" | "info";
  message: string;
  stack: string | null;
  context: Record<string, unknown>;
  user_id: string | null;
  clinic_id: string | null;
  url: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface ErrorLogsFilters {
  search?: string; // by message
  level?: "error" | "warning" | "info" | "all";
  page?: number;
  pageSize?: number;
}

export const useErrorLogs = (filters: ErrorLogsFilters = {}) => {
  const { hasRole } = useAuth();
  const enabled = hasRole("platform_admin");

  return useQuery<{ data: ErrorLogRow[]; count: number }>({
    queryKey: ["admin-error-logs", filters],
    enabled,
    staleTime: 15 * 1000,
    queryFn: async () => {
      const page = filters.page ?? 0;
      const pageSize = filters.pageSize ?? 50;

      let query = supabase
        .from("error_logs")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });

      if (filters.level && filters.level !== "all") {
        query = query.eq("level", filters.level);
      }
      if (filters.search && filters.search.trim().length > 0) {
        const term = `%${filters.search.trim()}%`;
        query = query.ilike("message", term);
      }

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;

      return {
        data: (data || []) as ErrorLogRow[],
        count: count ?? (data?.length ?? 0),
      };
    },
  });
};
