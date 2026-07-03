/**
 * Helper para registrar erros do servidor na tabela error_logs do Supabase
 * (criada na Fase 4 do painel admin). Visivel em /admin/logs aba "Erros".
 *
 * NUNCA lanca exception — falhas de logging nao podem afetar a aplicacao.
 *
 * Uso:
 *   import { logServerError } from "../lib/logServerError.js";
 *   try { ... } catch (err) {
 *     await logServerError(err, { source: "webhook", clinicId, phone });
 *   }
 */

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "";

/**
 * @param {unknown} err - Error ou string
 * @param {Object} [context] - metadata adicional (clinicId, phone, action, etc)
 * @param {string} [context.source] - origem do erro (ex: "webhook", "billing-proxy")
 * @param {string} [context.url] - URL relacionada ao erro
 * @param {string} [context.level] - "error" | "warning" | "info". Default "error"
 * @returns {Promise<void>}
 */
export async function logServerError(err, context = {}) {
  // Falhas de logging NUNCA propagam — engole tudo silenciosamente
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      console.warn("[logServerError] Supabase nao configurado, fallback console");
      console.error("[server error]", err, context);
      return;
    }

    const level =
      context.level === "warning" || context.level === "info"
        ? context.level
        : "error";

    const message = (() => {
      if (err instanceof Error) return err.message;
      if (typeof err === "string") return err;
      try {
        return JSON.stringify(err);
      } catch {
        return String(err);
      }
    })();

    const stack = err instanceof Error && err.stack ? err.stack : null;

    // Remove `level`, `url` do context (vão como colunas separadas) e
    // adiciona timestamp para correlacao em logs externos.
    const { level: _, url: ctxUrl, ...rest } = context;
    const payload = {
      level,
      message: String(message).slice(0, 4000),
      stack: stack ? String(stack).slice(0, 8000) : null,
      context: { ...rest, server_timestamp: new Date().toISOString() },
      url: ctxUrl ? String(ctxUrl).slice(0, 1000) : null,
      user_agent: null, // server-side, sem UA do browser
    };

    // Insere via service role direto na tabela (bypassa RLS).
    // Em paralelo logamos no console para correlacao com logs do app.
    console.error(`[${level}]`, message, rest);

    await fetch(`${SUPABASE_URL}/rest/v1/error_logs`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(payload),
    });
  } catch (loggingErr) {
    // Ultima linha de defesa — nem o logger pode quebrar
    console.error("[logServerError] Failed to log error:", loggingErr?.message);
  }
}
