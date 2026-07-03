import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface ApiKey {
  id: string;
  clinic_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  rate_limit: number;
  is_active: boolean;
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
  raw_key?: string; // only on creation
}

export interface ApiAccessLog {
  id: string;
  api_key_id: string;
  clinic_id: string;
  method: string;
  path: string;
  status_code: number;
  ip_address: string | null;
  user_agent: string | null;
  response_time_ms: number | null;
  created_at: string;
  api_key?: { name: string; key_prefix: string };
}

async function adminFetch(path: string, method = "GET", body?: unknown) {
  const token = localStorage.getItem("sb-auth-token") ||
    JSON.parse(localStorage.getItem("sb-" + (import.meta.env.VITE_SUPABASE_URL || "").split("//")[1]?.split(".")[0] + "-auth-token") || "{}").access_token;

  const res = await fetch(`/api/admin/${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(data.error || `Request failed: ${res.status}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

export function useApiKeys() {
  const { session } = useAuth();

  return useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const res = await fetch("/api/admin/api-keys", {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch API keys");
      const data = await res.json();
      return (data.data || []) as ApiKey[];
    },
    enabled: !!session?.access_token,
  });
}

export function useCreateApiKey() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: async (params: { name: string; scopes: string[]; rate_limit?: number; expires_at?: string | null }) => {
      const res = await fetch("/api/admin/api-keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(data.error || "Failed to create API key");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("API key criada com sucesso!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdateApiKey() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; name?: string; scopes?: string[]; rate_limit?: number; is_active?: boolean; expires_at?: string | null }) => {
      const res = await fetch(`/api/admin/api-keys/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error("Failed to update API key");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("API key atualizada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteApiKey() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/api-keys/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error("Failed to delete API key");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("API key revogada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useApiAccessLogs(limit = 50) {
  const { session } = useAuth();

  return useQuery({
    queryKey: ["api-access-logs", limit],
    queryFn: async () => {
      const res = await fetch(`/api/admin/api-access-logs?limit=${limit}`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch logs");
      const data = await res.json();
      return (data.data || []) as ApiAccessLog[];
    },
    enabled: !!session?.access_token,
  });
}
