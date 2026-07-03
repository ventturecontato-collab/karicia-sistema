import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

function authHeaders(token?: string) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export function useAiWebhookUrl() {
  const { session } = useAuth();

  return useQuery({
    queryKey: ["ai-webhook-url"],
    queryFn: async () => {
      const res = await fetch("/api/admin/ai-webhook", {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch AI webhook URL");
      const data = await res.json();
      return (data.data?.ai_webhook_url || null) as string | null;
    },
    enabled: !!session?.access_token,
  });
}

export function useUpdateAiWebhookUrl() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: async (url: string | null) => {
      const res = await fetch("/api/admin/ai-webhook", {
        method: "PATCH",
        headers: authHeaders(session?.access_token),
        body: JSON.stringify({ ai_webhook_url: url }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(data.error || "Failed to update");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-webhook-url"] });
      toast.success("Webhook de IA salvo!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useTestAiWebhook() {
  const { session } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/ai-webhook/test", {
        method: "POST",
        headers: authHeaders(session?.access_token),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(data.error || "Test failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      if (data.data?.ok) {
        toast.success(`Teste enviado! Status: ${data.data.status}`);
      } else {
        toast.error(`Webhook respondeu com status ${data.data?.status}`);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useToggleLeadAI() {
  const qc = useQueryClient();
  const { session } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, enabled }: { leadId: string; enabled: boolean }) => {
      const res = await fetch(`/api/leads/${leadId}/toggle-ai`, {
        method: "POST",
        headers: authHeaders(session?.access_token),
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(data.error || "Failed to toggle AI");
      }
      return res.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["lead", vars.leadId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
