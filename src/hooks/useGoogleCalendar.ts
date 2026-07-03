import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { getAuthHeaders } from "@/lib/authFetch";

const API_BASE = "/api/gcal";

interface GCalStatus {
  connected: boolean;
  google_email?: string;
  sync_enabled?: boolean;
  last_sync_at?: string;
  calendar_id?: string;
}

interface SyncResult {
  ok: boolean;
  created: number;
  updated: number;
  cancelled: number;
  total_events: number;
}

export const useGoogleCalendarStatus = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery<GCalStatus>({
    queryKey: ["gcal-status", clinicId],
    queryFn: async () => {
      if (!clinicId) return { connected: false };
      const res = await fetch(`${API_BASE}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({ clinic_id: clinicId }),
      });
      if (!res.ok) throw new Error("Falha ao verificar status");
      return res.json();
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });
};

export const useConnectGoogleCalendar = () => {
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const clinicId = profile?.clinic_id;
      const userId = user?.id;
      if (!clinicId || !userId) throw new Error("Não autenticado");

      const res = await fetch(
        `${API_BASE}/auth?clinic_id=${clinicId}&user_id=${userId}`,
        { headers: await getAuthHeaders() },
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Falha ao gerar URL de autenticação");
      }
      const { url } = await res.json();
      window.location.href = url;
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useDisconnectGoogleCalendar = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const clinicId = profile?.clinic_id;
      if (!clinicId) throw new Error("Não autenticado");

      const res = await fetch(`${API_BASE}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({ clinic_id: clinicId }),
      });
      if (!res.ok) throw new Error("Falha ao desconectar");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["gcal-status"] });
      toast.success("Google Calendar desconectado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
};

export const useSyncGoogleCalendar = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation<SyncResult>({
    mutationFn: async () => {
      const clinicId = profile?.clinic_id;
      if (!clinicId) throw new Error("Não autenticado");

      const res = await fetch(`${API_BASE}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({ clinic_id: clinicId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Falha na sincronização");
      }
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["gcal-status"] });
      const parts = [];
      if (data.created) parts.push(`${data.created} criados`);
      if (data.updated) parts.push(`${data.updated} atualizados`);
      if (data.cancelled) parts.push(`${data.cancelled} cancelados`);
      toast.success(
        parts.length > 0
          ? `Sincronizado: ${parts.join(", ")}`
          : "Tudo sincronizado, sem alterações"
      );
    },
    onError: (e: Error) => toast.error(`Erro na sincronização: ${e.message}`),
  });
};

export interface PushToGoogleResult {
  synced: boolean;
  reason?: string;
  error?: string;
}

/**
 * Push a local appointment to Google Calendar. Returns a structured result so
 * callers can surface a soft warning when the sync fails without blocking the
 * main action (appointment creation still succeeds locally).
 */
export async function pushAppointmentToGoogle(
  clinicId: string,
  appointmentId: string,
): Promise<PushToGoogleResult> {
  try {
    const res = await fetch(`${API_BASE}/push-to-google`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
      body: JSON.stringify({ clinic_id: clinicId, appointment_id: appointmentId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      synced?: boolean;
      reason?: string;
      error?: string;
    };
    if (!res.ok) {
      console.error("[gcal] push failed", res.status, data);
      return { synced: false, error: data?.error || `HTTP ${res.status}` };
    }
    if (data.synced === false) {
      return { synced: false, reason: data.reason };
    }
    return { synced: true };
  } catch (err) {
    console.error("[gcal] push network error", err);
    return { synced: false, error: (err as Error).message };
  }
}
