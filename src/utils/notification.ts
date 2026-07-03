// Wrapper sobre Notification API do browser.
//
// Vantagens vs toast in-app:
// - SO toca o som (sem problema de autoplay do browser)
// - Aparece mesmo com a aba minimizada / em outro app
// - Click foca a aba e navega pro lead
//
// Limitacoes:
// - iOS Safari nao suporta Notification API no contexto web (so PWA)
// - Requer HTTPS (temos)
// - Permissao precisa ser pedida em user gesture (click)

const DISMISSED_KEY = "ventture_notif_prompt_dismissed";

export type NotifPermissionState = "granted" | "denied" | "default" | "unsupported";

export function getNotificationPermission(): NotifPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as NotifPermissionState;
}

export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<NotifPermissionState> {
  if (!isNotificationSupported()) return "unsupported";
  if (Notification.permission !== "default") {
    return Notification.permission as NotifPermissionState;
  }
  try {
    const result = await Notification.requestPermission();
    localStorage.setItem(DISMISSED_KEY, "1");
    return result as NotifPermissionState;
  } catch {
    return "default";
  }
}

/** Mostra prompt suave (banner) so se nunca foi pedido nem dispensado. */
export function shouldShowSoftPrompt(): boolean {
  if (!isNotificationSupported()) return false;
  if (getNotificationPermission() !== "default") return false;
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(DISMISSED_KEY) !== "1";
}

export function dismissSoftPrompt() {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(DISMISSED_KEY, "1");
}

interface ShowOpts {
  title: string;
  body?: string;
  tag?: string;
  onClick?: () => void;
}

/**
 * Tenta mostrar notificacao nativa. Retorna true se foi enviada.
 * O SO toca o som default de notificacao automaticamente.
 */
export function showNativeNotification({ title, body, tag, onClick }: ShowOpts): boolean {
  if (getNotificationPermission() !== "granted") return false;
  try {
    const n = new Notification(title, {
      body: body || "",
      tag: tag || `notif-${Date.now()}`,
      icon: "/favicon.ico",
      badge: "/favicon.ico",
    });
    n.onclick = () => {
      window.focus();
      onClick?.();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
