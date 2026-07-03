import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { getAuthHeaders } from "@/lib/authFetch";

export interface WhatsAppInstance {
  id: string;
  clinic_id: string;
  instance_name: string;
  api_url: string;
  api_token: string;
  session_key: string;
  status: "disconnected" | "qr_pending" | "connected";
  phone_number: string | null;
  qr_code: string | null;
  webhook_url: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Call uazapi v2 via server proxy (/api/uazapi).
 * Credentials are fetched server-side — only clinicId is sent from client.
 */
async function callUazapi(
  clinicId: string,
  action: string,
  params: Record<string, unknown> = {}
) {
  try {
    const res = await fetch("/api/uazapi", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
      body: JSON.stringify({
        action,
        clinicId,
        ...params,
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || errData.message || `uazapi error: ${res.status}`);
    }
    return await res.json();
  } catch (err: any) {
    // If local proxy unavailable (production), fall back to Edge Function
    if (err.message?.includes("Failed to fetch") || err.message?.includes("NetworkError")) {
      const { data, error } = await supabase.functions.invoke("whatsapp-proxy", {
        body: { action, clinicId, ...params },
      });
      if (error) throw new Error(error.message || "Erro na chamada ao proxy WhatsApp");
      return data;
    }
    throw err;
  }
}

/** Build webhook URL pointing to production server or current origin (dev) */
function getWebhookUrl(clinicId: string): string {
  const base = import.meta.env.VITE_WEBHOOK_BASE_URL || window.location.origin;
  return `${base}/api/whatsapp-webhook?clinic_id=${clinicId}`;
}

/** Register webhook on uazapi so incoming messages are forwarded to our system */
async function registerWebhook(clinicId: string) {
  const webhookUrl = getWebhookUrl(clinicId);
  try {
    await callUazapi(clinicId, "setWebhook", { webhookUrl });
    // Save webhook URL in DB
    await supabase
      .from("whatsapp_instances")
      .update({ webhook_url: webhookUrl, updated_at: new Date().toISOString() })
      .eq("clinic_id", clinicId);
    console.log("[WhatsApp] Webhook registered:", webhookUrl);
  } catch (err) {
    console.warn("[WhatsApp] Failed to register webhook:", err);
  }
}

/** Parse status from uazapi v2 response */
function parseConnected(data: any): boolean {
  // GET /instance/status returns { instance: { status: "connected" }, status: { connected: true } }
  // POST /instance/connect returns { connected: true, instance: { status: "connected" } }
  return (
    data?.instance?.status === "connected" ||
    data?.status?.connected === true ||
    data?.connected === true
  );
}

// Get WhatsApp instance for the current clinic
export function useWhatsAppInstance() {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["whatsapp-instance", clinicId],
    queryFn: async () => {
      if (!clinicId) return null;
      const { data, error } = await supabase
        .from("whatsapp_instances")
        .select("id, clinic_id, instance_name, status, phone_number, qr_code, webhook_url, created_at, updated_at")
        .eq("clinic_id", clinicId)
        .maybeSingle();
      if (error) throw error;
      return data as WhatsAppInstance | null;
    },
    enabled: !!clinicId,
    staleTime: 10_000,
  });
}

// Poll connection status (when QR pending — waits for user to scan)
export function useWhatsAppStatus(enabled = false) {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const qc = useQueryClient();

  return useQuery({
    queryKey: ["whatsapp-status", clinicId],
    queryFn: async () => {
      if (!clinicId) return null;

      const statusData = await callUazapi(clinicId, "status");
      const isConnected = parseConnected(statusData);
      const owner = statusData?.instance?.owner || null;

      // Update DB
      const updates: Record<string, unknown> = {
        status: isConnected ? "connected" : "disconnected",
        updated_at: new Date().toISOString(),
      };
      if (owner) updates.phone_number = owner;
      await supabase.from("whatsapp_instances").update(updates).eq("clinic_id", clinicId);

      if (isConnected) {
        await registerWebhook(clinicId);
        qc.invalidateQueries({ queryKey: ["whatsapp-instance"] });
        toast.success("WhatsApp conectado com sucesso!");
      }

      return { ...statusData, is_connected: isConnected };
    },
    enabled: enabled && !!clinicId,
    refetchInterval: 5_000,
    staleTime: 3_000,
  });
}

// Save instance config
export function useSaveInstance() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (config: { instance_name: string; api_url: string; api_token: string; session_key: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      const { data: existing } = await supabase
        .from("whatsapp_instances")
        .select("id")
        .eq("clinic_id", profile.clinic_id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("whatsapp_instances")
          .update({ ...config, updated_at: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("whatsapp_instances")
          .insert({ ...config, clinic_id: profile.clinic_id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["whatsapp-instance"] });
      toast.success("Configuração salva!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// Check if session is already connected on uazapi (called after saving config)
export function useCheckStatus() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      const statusData = await callUazapi(profile.clinic_id, "status");
      const isConnected = parseConnected(statusData);
      const owner = statusData?.instance?.owner || null;

      const updates: Record<string, unknown> = {
        status: isConnected ? "connected" : "disconnected",
        updated_at: new Date().toISOString(),
      };
      if (owner) updates.phone_number = owner;

      await supabase.from("whatsapp_instances").update(updates).eq("clinic_id", profile.clinic_id);

      return { isConnected, statusData };
    },
    onSuccess: async ({ isConnected }) => {
      if (isConnected && profile?.clinic_id) {
        await registerWebhook(profile.clinic_id);
      }
      qc.invalidateQueries({ queryKey: ["whatsapp-instance"] });
      if (isConnected) {
        toast.success("WhatsApp já está conectado!");
      }
    },
    onError: (e: Error) => toast.error(`Erro ao verificar status: ${e.message}`),
  });
}

// Connect: calls /instance/connect which returns QR code in response
export function useConnectWhatsApp() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Connect — uazapi v2 returns QR code in the response body
      const connectData = await callUazapi(profile.clinic_id, "connect");

      const isConnected = parseConnected(connectData);
      const qrCode = connectData?.instance?.qrcode || null;
      const owner = connectData?.instance?.owner || null;

      if (isConnected) {
        // Already connected — update DB + register webhook
        const updates: Record<string, unknown> = { status: "connected", qr_code: null, updated_at: new Date().toISOString() };
        if (owner) updates.phone_number = owner;
        await supabase.from("whatsapp_instances").update(updates).eq("clinic_id", profile.clinic_id);
        await registerWebhook(profile.clinic_id);
        toast.success("WhatsApp já está conectado!");
      } else if (qrCode) {
        // Got QR code — save and set status to qr_pending
        await supabase
          .from("whatsapp_instances")
          .update({ qr_code: qrCode, status: "qr_pending", updated_at: new Date().toISOString() })
          .eq("clinic_id", profile.clinic_id);
      }

      return { ...connectData, qr_code: qrCode, is_connected: isConnected };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["whatsapp-instance"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// Disconnect via API + update DB
export function useDisconnectWhatsApp() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Call uazapi disconnect
      await callUazapi(profile.clinic_id, "disconnect");

      // Update DB
      await supabase
        .from("whatsapp_instances")
        .update({ status: "disconnected", qr_code: null, phone_number: null, updated_at: new Date().toISOString() })
        .eq("clinic_id", profile.clinic_id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["whatsapp-instance"] });
      toast.success("WhatsApp desconectado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

// Send message via WhatsApp — POST /send/text
export function useSendWhatsAppMessage() {
  return useMutation({
    mutationFn: async ({ clinicId, number, text }: { clinicId: string; number: string; text: string }) => {
      return callUazapi(clinicId, "sendText", { number, text });
    },
  });
}
