import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

const UAZAPI_TIMEOUT_MS = 30_000; // 30s — videos podem demorar pra subir pro uazapi
const RETRY_STATUSES = new Set([502, 503, 504]);
const MAX_RETRIES = 1; // 1 retry em status retryable, total 2 tentativas

/** Fetch WhatsApp instance credentials from DB for a clinic */
async function getInstanceForClinic(clinicId) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/whatsapp_instances?clinic_id=eq.${encodeURIComponent(clinicId)}&limit=1&select=id,api_url,session_key,instance_name,status`,
    {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.[0] || null;
}

/** Fetch com timeout via AbortController */
async function fetchWithTimeout(url, options = {}, timeoutMs = UAZAPI_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch wrapper que faz retry automatico em status 502/503/504 (uazapi
 * temporariamente indisponivel). Backoff: 1s entre tentativas.
 */
async function fetchUazapiWithRetry(url, options, action) {
  let lastRes = null;
  let lastErr = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetchWithTimeout(url, options);
      if (RETRY_STATUSES.has(res.status) && attempt < MAX_RETRIES) {
        console.warn(
          `[proxy] ${action}: uazapi retornou ${res.status} (tentativa ${attempt + 1}/${MAX_RETRIES + 1}), tentando de novo em 1s`,
        );
        // Drena body pra liberar conexao antes do retry
        try { await res.text(); } catch { /* ignore */ }
        await sleep(1000);
        lastRes = res;
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      const isAbort = err?.name === "AbortError";
      if (attempt < MAX_RETRIES) {
        console.warn(
          `[proxy] ${action}: erro de rede${isAbort ? " (timeout)" : ""} (tentativa ${attempt + 1}/${MAX_RETRIES + 1}), tentando de novo em 1s:`,
          err?.message,
        );
        await sleep(1000);
        continue;
      }
      throw err;
    }
  }
  if (lastRes) return lastRes;
  throw lastErr ?? new Error("Falha ao chamar uazapi");
}

router.post("/", requireAuth, async (req, res) => {
  try {
    const { action, clinicId, ...params } = req.body;

    if (!clinicId) {
      return res.status(400).json({ error: "clinicId is required" });
    }
    // Previne IDOR: clinicId do body deve ser o do usuario autenticado.
    if (clinicId !== req.auth.clinicId) {
      return res.status(403).json({ error: "Clinic mismatch" });
    }

    // Fetch credentials server-side — never trust client with tokens
    const instance = await getInstanceForClinic(clinicId);
    if (!instance) {
      return res.status(404).json({ error: "Instância WhatsApp não configurada" });
    }

    const url = instance.api_url.replace(/\/$/, "");
    const hdrs = { "Content-Type": "application/json", token: instance.session_key };
    let uazRes;

    switch (action) {
      case "connect":
        uazRes = await fetchUazapiWithRetry(`${url}/instance/connect`, { method: "POST", headers: hdrs }, action);
        break;

      case "status":
        uazRes = await fetchUazapiWithRetry(`${url}/instance/status`, { method: "GET", headers: hdrs }, action);
        break;

      case "disconnect":
        uazRes = await fetchUazapiWithRetry(`${url}/instance/disconnect`, { method: "POST", headers: hdrs }, action);
        break;

      case "sendText": {
        const body = { number: params.number, text: params.text };
        if (params.replyid) body.replyid = params.replyid;
        uazRes = await fetchUazapiWithRetry(`${url}/send/text`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify(body),
        }, action);
        break;
      }

      case "sendImage":
        uazRes = await fetchUazapiWithRetry(`${url}/send/image`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify({ number: params.number, imageUrl: params.url, caption: params.caption || "" }),
        }, action);
        break;

      case "sendMedia": {
        // uazapi POST /send/media — campos oficiais: number, type, file,
        // text (caption), docName (so pra document), mimetype, replyid.
        // Nomes "caption" e "fileName" (que ja usamos internamente) sao
        // traduzidos aqui pra nao ter que mudar o client inteiro.
        // O campo `file` aceita URL http(s) OU data URI base64 — preferimos
        // URL quando possivel (body ~200B vs ~20MB em base64 de video).
        const media = params.media || "";
        const isUrl = /^https?:\/\//i.test(media);
        const fileData = isUrl
          ? media
          : media.includes(",")
            ? media
            : `data:${params.mimetype || "application/octet-stream"};base64,${media}`;
        const body = {
          number: params.number,
          file: fileData,
          type: params.type,
          mimetype: params.mimetype,
          text: params.caption || "",
        };
        if (params.type === "document" && params.fileName) {
          body.docName = params.fileName;
        }
        if (params.replyid) body.replyid = params.replyid;
        uazRes = await fetchUazapiWithRetry(`${url}/send/media`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify(body),
        }, action);
        break;
      }

      case "reactMessage":
        uazRes = await fetchUazapiWithRetry(`${url}/message/react`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify({ number: params.number, text: params.emoji, id: params.messageId }),
        }, action);
        break;

      case "checkNumber":
        uazRes = await fetchUazapiWithRetry(`${url}/chat/check`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify({ numbers: params.numbers }),
        }, action);
        break;

      case "getProfilePicture":
        uazRes = await fetchUazapiWithRetry(`${url}/chat/details`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify({ number: params.number, preview: true }),
        }, action);
        break;

      case "setWebhook":
        uazRes = await fetchUazapiWithRetry(`${url}/webhook`, {
          method: "POST", headers: hdrs,
          body: JSON.stringify({ url: params.webhookUrl, enabled: true, events: ["messages", "messages_update"] }),
        }, action);
        break;

      case "getWebhook":
        uazRes = await fetchUazapiWithRetry(`${url}/webhook`, { method: "GET", headers: hdrs }, action);
        break;

      default:
        return res.status(400).json({ error: `Ação desconhecida: ${action}` });
    }

    const data = await uazRes.text();

    // Logging detalhado de erros do uazapi pra facilitar debug
    if (uazRes.status >= 400) {
      const truncated = data.length > 1000 ? data.slice(0, 1000) + "...[truncated]" : data;
      console.warn(
        `[proxy] ${action}: uazapi retornou ${uazRes.status} apos retries — body: ${truncated}`,
      );

      // Tenta parsear body do uazapi pra incluir nos detalhes
      let upstreamBody = null;
      try { upstreamBody = JSON.parse(data); } catch { upstreamBody = data ? data.slice(0, 500) : null; }

      // Em 502/503/504, retorna mensagem amigavel + Retry-After pro client
      if (RETRY_STATUSES.has(uazRes.status)) {
        res.setHeader("Retry-After", "5");
        return res.status(uazRes.status).json({
          error: "WhatsApp temporariamente indisponível",
          message: "O servidor de WhatsApp está sobrecarregado. Verifique se a instância está conectada em Configurações > WhatsApp.",
          retryable: true,
          upstreamStatus: uazRes.status,
          upstreamBody,
        });
      }

      // Para outros 4xx/5xx, ainda incluimos o body do uazapi pra debug
      try {
        const parsed = JSON.parse(data);
        return res.status(uazRes.status).json({
          ...parsed,
          upstreamStatus: uazRes.status,
        });
      } catch {
        // Body nao e JSON valido — retorna como string
        return res.status(uazRes.status).json({
          error: data || `uazapi retornou ${uazRes.status}`,
          upstreamStatus: uazRes.status,
        });
      }
    }

    res.status(uazRes.status).type("json").send(data);
  } catch (err) {
    const isAbort = err?.name === "AbortError";
    console.error(
      `[proxy] Error em "${req.body?.action}":`,
      isAbort ? "TIMEOUT (>30s)" : err.message,
    );
    if (isAbort) {
      return res.status(504).json({
        error: "Tempo limite excedido",
        message: "O envio demorou demais. Verifique sua conexão e tente novamente.",
        retryable: true,
      });
    }
    res.status(502).json({
      error: "Falha de comunicação com WhatsApp",
      message: err?.message || "Erro de rede ao contatar o servidor de WhatsApp",
      retryable: true,
    });
  }
});

export default router;
