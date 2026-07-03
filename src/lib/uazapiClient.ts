import { toast } from "sonner";

import { getAuthHeaders } from "@/lib/authFetch";
import { logError } from "@/lib/logError";

export interface UazapiCallOptions {
  /** Body que vai como JSON pro proxy (sem o action — passe action separado). */
  body: Record<string, unknown>;
  /** Tempo limite em ms. Default 60s pra acomodar uploads de mídia. */
  timeoutMs?: number;
  /** Numero de retries adicionais em status 5xx retryable. Default 1. */
  retries?: number;
  /** Tag pra logs. Default = body.action. */
  context?: string;
}

export interface UazapiError extends Error {
  status?: number;
  retryable?: boolean;
  upstreamStatus?: number;
  /** Resposta JSON parseada do servidor, quando disponível. */
  responseBody?: unknown;
}

const RETRYABLE_CLIENT_STATUSES = new Set([502, 503, 504]);
const DEFAULT_TIMEOUT_MS = 60_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const makeError = (
  message: string,
  extra: Partial<UazapiError> = {},
): UazapiError => {
  const err = new Error(message) as UazapiError;
  Object.assign(err, extra);
  return err;
};

/**
 * Mensagem amigável para o usuário a partir de um erro/resposta.
 * Use isto em toast.error após capturar um UazapiError.
 */
export function friendlyUazapiError(err: unknown): string {
  if (err instanceof Error) {
    const u = err as UazapiError;
    if (u.status === 503 || u.upstreamStatus === 503) {
      return "WhatsApp não respondeu — verifique se a instância está conectada em Configurações > WhatsApp.";
    }
    if (u.status === 504 || u.upstreamStatus === 504) {
      return "Tempo limite excedido. Verifique sua conexão e tente novamente.";
    }
    if (u.status === 502 || u.upstreamStatus === 502) {
      return "Falha de comunicação com WhatsApp. Verifique a conexão da sua instância.";
    }
    if (u.status === 401 || u.status === 403) {
      return "Sessão inválida ou sem permissão. Faça login novamente.";
    }
    if (u.status === 404) {
      return "Instância do WhatsApp não configurada. Configure em Configurações > WhatsApp.";
    }
    if (u.status === 413 || /large|big|payload/i.test(u.message)) {
      return "Arquivo muito grande. Reduza o tamanho e tente novamente.";
    }
    return u.message || "Falha ao enviar pelo WhatsApp.";
  }
  return "Falha ao enviar pelo WhatsApp.";
}

/**
 * Verifica se o erro sugere que a instância do WhatsApp está com problema
 * (desconectada, sobrecarregada, etc). Em true, vale mostrar toast com CTA
 * "Verificar WhatsApp" que leva para /configuracoes?tab=whatsapp.
 */
export function shouldOfferReconnect(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const u = err as UazapiError;
  const status = u.status ?? u.upstreamStatus;
  return status === 502 || status === 503 || status === 504 || status === 404;
}

/**
 * Mostra um toast.error com a mensagem amigável e, se for caso de instância
 * com problema, inclui ação "Verificar WhatsApp" que leva para a página
 * de configurações.
 */
export function notifyUazapiError(err: unknown): void {
  const message = friendlyUazapiError(err);
  if (shouldOfferReconnect(err)) {
    toast.error(message, {
      duration: 8000,
      action: {
        label: "Verificar WhatsApp",
        onClick: () => {
          window.location.href = "/configuracoes?tab=whatsapp";
        },
      },
    });
  } else {
    toast.error(message);
  }
}

async function fetchOnce(
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(await getAuthHeaders()),
    };
    return await fetch("/api/uazapi", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const tryParseJson = async (res: Response): Promise<unknown> => {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * Chama /api/uazapi com retry automático em 502/503/504 e network errors.
 * Lança UazapiError com status/retryable/responseBody quando falha. Em
 * sucesso, retorna o body JSON parseado.
 */
export async function uazapiCall<T = unknown>(
  options: UazapiCallOptions,
): Promise<T> {
  const {
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = 1,
    context = String(body.action ?? "uazapi"),
  } = options;

  let lastError: UazapiError | null = null;
  const totalAttempts = retries + 1;

  for (let attempt = 1; attempt <= totalAttempts; attempt++) {
    try {
      const res = await fetchOnce(body, timeoutMs);
      const parsed = await tryParseJson(res);

      if (res.ok) {
        return parsed as T;
      }

      const errorMessage =
        (parsed as { error?: string; message?: string } | null)?.message ||
        (parsed as { error?: string } | null)?.error ||
        `HTTP ${res.status}`;

      const upstreamStatus =
        (parsed as { upstreamStatus?: number } | null)?.upstreamStatus;
      const isRetryableStatus =
        RETRYABLE_CLIENT_STATUSES.has(res.status) ||
        (typeof upstreamStatus === "number" &&
          RETRYABLE_CLIENT_STATUSES.has(upstreamStatus));
      const retryable =
        (parsed as { retryable?: boolean } | null)?.retryable ?? isRetryableStatus;

      lastError = makeError(errorMessage, {
        status: res.status,
        retryable,
        upstreamStatus,
        responseBody: parsed,
      });

      if (retryable && attempt < totalAttempts) {
        const delay = 1500 * attempt; // backoff: 1.5s, 3s
        console.warn(
          `[uazapi] ${context}: ${res.status} (tentativa ${attempt}/${totalAttempts}), retry em ${delay}ms`,
        );
        await sleep(delay);
        continue;
      }

      throw lastError;
    } catch (err) {
      // AbortError (timeout) ou erro de rede
      const isAbort = (err as Error)?.name === "AbortError";
      const isNetwork =
        err instanceof TypeError ||
        /network|failed to fetch/i.test((err as Error)?.message ?? "");

      if (
        (isAbort || isNetwork) &&
        attempt < totalAttempts &&
        !(err as UazapiError).status
      ) {
        const delay = 1500 * attempt;
        console.warn(
          `[uazapi] ${context}: ${isAbort ? "timeout" : "network error"} (tentativa ${attempt}/${totalAttempts}), retry em ${delay}ms`,
        );
        lastError = makeError(
          isAbort ? "Tempo limite excedido" : "Falha de rede",
          { status: isAbort ? 504 : undefined, retryable: true },
        );
        await sleep(delay);
        continue;
      }

      // Re-lança o erro original (que pode ser UazapiError do throw acima)
      const finalError =
        (err as UazapiError).status !== undefined
          ? (err as UazapiError)
          : makeError(
              isAbort
                ? "Tempo limite excedido (>60s)"
                : (err as Error).message || "Falha de rede",
              {
                status: isAbort ? 504 : undefined,
                retryable: isAbort || isNetwork,
              },
            );

      // Loga em error_logs (silenciosamente — não bloqueia o caller)
      void logError(finalError, {
        context: {
          source: "uazapiCall",
          action: String(body.action ?? "unknown"),
          status: finalError.status,
          upstreamStatus: finalError.upstreamStatus,
          attempts: attempt,
        },
      });

      throw finalError;
    }
  }

  // Não deveria chegar aqui, mas TypeScript exige
  throw lastError ?? makeError("Falha ao chamar uazapi");
}
