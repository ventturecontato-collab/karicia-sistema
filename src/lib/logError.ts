import { supabase } from "@/integrations/supabase/client";

export type LogLevel = "error" | "warning" | "info";

interface LogErrorOptions {
  level?: LogLevel;
  context?: Record<string, unknown>;
  /** Sobrescreve a URL atual (default: window.location.href) */
  url?: string;
}

/**
 * Registra um erro no banco (tabela error_logs) via RPC log_error.
 * Falhas silenciosas — nunca lança exceção (não queremos que o tracking
 * de erros derrube a UX). Em desenvolvimento também loga no console.
 */
export async function logError(
  err: unknown,
  options: LogErrorOptions = {},
): Promise<void> {
  try {
    const message = errorMessage(err);
    const stack = errorStack(err);
    const level = options.level ?? "error";
    const url = options.url ?? (typeof window !== "undefined" ? window.location.href : null);
    const userAgent =
      typeof navigator !== "undefined" ? navigator.userAgent : null;

    if (import.meta.env.DEV) {
      // Mantém visibilidade no console em dev
      const prefix = `[logError:${level}]`;
      if (level === "error") console.error(prefix, message, options.context, err);
      else if (level === "warning") console.warn(prefix, message, options.context);
      else console.log(prefix, message, options.context);
    }

    await supabase.rpc("log_error", {
      p_message: message,
      p_level: level,
      p_stack: stack ?? null,
      p_context: (options.context ?? {}) as never,
      p_url: url ?? null,
      p_user_agent: userAgent ?? null,
    });
  } catch {
    // Engole — tracking de erro nunca pode quebrar a aplicação
  }
}

const errorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === "string") return m;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
};

const errorStack = (err: unknown): string | null => {
  if (err instanceof Error && err.stack) return err.stack;
  return null;
};
