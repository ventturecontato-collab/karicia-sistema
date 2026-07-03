import { Router } from "express";
import crypto from "crypto";
import { isUrlSafe } from "../lib/urlSafety.js";
import { logServerError } from "../lib/logServerError.js";
import { processIncomingMessage } from "./webhook-receiver.js";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

async function sbFetch(path, method = "GET", body, extraHeaders = {}) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (method === "POST") headers.Prefer = "return=representation";
  if (method === "PATCH") headers.Prefer = "return=representation";

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Supabase ${method} ${path}: ${res.status} - ${text}`);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

// Verify Supabase JWT from frontend and extract clinic_id
async function verifyAuth(req, res) {
  const authHeader = req.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }

  try {
    // Use Supabase auth API to verify token and get user
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: "Invalid session" });
      return null;
    }
    const user = await userRes.json();

    // Get user's clinic_id from profiles
    const profiles = await sbFetch(`profiles?user_id=eq.${user.id}&limit=1`, "GET");
    const profile = profiles?.[0];
    if (!profile?.clinic_id) {
      res.status(403).json({ error: "No clinic associated" });
      return null;
    }

    return { userId: user.id, clinicId: profile.active_clinic_id || profile.clinic_id, profileId: profile.id };
  } catch (err) {
    console.error("[api-keys-admin] Auth error:", err.message);
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

// POST /api/admin/api-keys — Create new API key
router.post("/api-keys", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const { name, scopes = [], rate_limit = 60, expires_at = null } = req.body;
    if (!name?.trim()) return res.status(422).json({ error: "Name is required" });

    // Generate raw key: vtt_ + 40 hex chars
    const rawKey = "vtt_" + crypto.randomBytes(20).toString("hex");
    const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
    const keyPrefix = rawKey.substring(0, 8);

    const created = await sbFetch("api_keys", "POST", {
      clinic_id: auth.clinicId,
      name: name.trim(),
      key_hash: keyHash,
      key_prefix: keyPrefix,
      scopes,
      rate_limit,
      expires_at,
      created_by: auth.profileId,
    });

    const row = created?.[0];
    // Return the raw key ONLY on creation — it cannot be retrieved later
    res.status(201).json({ data: { ...row, raw_key: rawKey } });
  } catch (err) {
    console.error("[api-keys-admin] Create error:", err.message);
    res.status(500).json({ error: "Failed to create API key" });
  }
});

// GET /api/admin/api-keys — List API keys for clinic
router.get("/api-keys", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const rows = await sbFetch(
      `api_keys?clinic_id=eq.${auth.clinicId}&order=created_at.desc&select=id,clinic_id,name,key_prefix,scopes,rate_limit,is_active,last_used_at,expires_at,created_at`,
      "GET"
    );
    res.json({ data: rows || [] });
  } catch (err) {
    console.error("[api-keys-admin] List error:", err.message);
    res.status(500).json({ error: "Failed to list API keys" });
  }
});

// PATCH /api/admin/api-keys/:id — Update API key
router.patch("/api-keys/:id", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    // Verify key belongs to clinic
    const existing = await sbFetch(
      `api_keys?id=eq.${req.params.id}&clinic_id=eq.${auth.clinicId}&limit=1`, "GET"
    );
    if (!existing?.[0]) return res.status(404).json({ error: "API key not found" });

    const allowed = ["name", "scopes", "rate_limit", "is_active", "expires_at"];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    updates.updated_at = new Date().toISOString();

    const updated = await sbFetch(`api_keys?id=eq.${req.params.id}`, "PATCH", updates);
    res.json({ data: updated?.[0] });
  } catch (err) {
    console.error("[api-keys-admin] Update error:", err.message);
    res.status(500).json({ error: "Failed to update API key" });
  }
});

// DELETE /api/admin/api-keys/:id — Revoke API key
router.delete("/api-keys/:id", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const existing = await sbFetch(
      `api_keys?id=eq.${req.params.id}&clinic_id=eq.${auth.clinicId}&limit=1`, "GET"
    );
    if (!existing?.[0]) return res.status(404).json({ error: "API key not found" });

    await sbFetch(`api_keys?id=eq.${req.params.id}`, "DELETE");
    res.status(204).end();
  } catch (err) {
    console.error("[api-keys-admin] Delete error:", err.message);
    res.status(500).json({ error: "Failed to delete API key" });
  }
});

// GET /api/admin/api-access-logs — Recent access logs
router.get("/api-access-logs", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const rows = await sbFetch(
      `api_access_logs?clinic_id=eq.${auth.clinicId}&order=created_at.desc&limit=${limit}&select=*,api_key:api_keys!api_access_logs_api_key_id_fkey(name,key_prefix)`,
      "GET"
    );
    res.json({ data: rows || [] });
  } catch (err) {
    console.error("[api-keys-admin] Logs error:", err.message);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// ─── AI Webhook URL Management ──────────────────────────────────────

// GET /api/admin/ai-webhook — Get current AI webhook URL
router.get("/ai-webhook", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const clinics = await sbFetch(
      `clinics?id=eq.${auth.clinicId}&select=ai_webhook_url&limit=1`,
      "GET"
    );
    res.json({ data: { ai_webhook_url: clinics?.[0]?.ai_webhook_url || null } });
  } catch (err) {
    console.error("[api-keys-admin] AI webhook GET error:", err.message);
    res.status(500).json({ error: "Failed to fetch AI webhook URL" });
  }
});

// PATCH /api/admin/ai-webhook — Update AI webhook URL
router.patch("/ai-webhook", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const { ai_webhook_url } = req.body;

    // Allow null/empty to clear. Anti-SSRF: bloqueia URL nao-https / IP privado
    // / metadata cloud ja na gravacao — assim valor malicioso nem entra no banco.
    if (ai_webhook_url && typeof ai_webhook_url === "string" && ai_webhook_url.trim()) {
      const trimmed = ai_webhook_url.trim();
      if (!isUrlSafe(trimmed)) {
        return res.status(422).json({
          error: "URL inválida — use HTTPS apontando para um host público (sem IP interno/localhost)",
        });
      }
    }

    const url = ai_webhook_url?.trim() || null;
    await sbFetch(`clinics?id=eq.${auth.clinicId}`, "PATCH", { ai_webhook_url: url });
    res.json({ data: { ai_webhook_url: url } });
  } catch (err) {
    console.error("[api-keys-admin] AI webhook PATCH error:", err.message);
    res.status(500).json({ error: "Failed to update AI webhook URL" });
  }
});

// POST /api/admin/ai-webhook/test — Send test payload to configured URL
router.post("/ai-webhook/test", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const clinics = await sbFetch(
      `clinics?id=eq.${auth.clinicId}&select=ai_webhook_url&limit=1`,
      "GET"
    );
    const url = clinics?.[0]?.ai_webhook_url;
    if (!url) {
      return res.status(422).json({ error: "Nenhuma URL de webhook configurada" });
    }
    // Anti-SSRF defense-in-depth: revalida mesmo que ja esteja salva no banco
    // (URLs antigas pre-fix podem ter passado).
    if (!isUrlSafe(url)) {
      return res.status(422).json({
        error: "URL configurada é insegura (host interno/não-HTTPS). Atualize para uma URL pública HTTPS.",
      });
    }

    const payload = {
      event: "ai.toggle.test",
      lead: {
        id: "00000000-0000-0000-0000-000000000000",
        name: "Lead de Teste",
        phone: "5500000000000",
        email: "teste@exemplo.com",
        stage: "Novo Lead",
        status: "novo",
        ai_enabled: true,
        source: "whatsapp",
        notes: null,
        priority: "media",
        chat_link: "https://app-ventturehealth.g1qdop.easypanel.host/crm/chat/00000000-0000-0000-0000-000000000000",
      },
      operation: "activate",
      clinic_id: auth.clinicId,
      timestamp: new Date().toISOString(),
    };

    const webhookRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    res.json({ data: { status: webhookRes.status, ok: webhookRes.ok } });
  } catch (err) {
    console.error("[api-keys-admin] AI webhook test error:", err.message);
    res.status(500).json({ error: `Falha ao enviar teste: ${err.message}` });
  }
});

// ─── Backfill: recupera mensagens/leads perdidos da uazapi ──────────────────
// One-shot. Varre os chats recentes da instancia e reimporta mensagens INBOUND
// das ultimas 48h que ainda nao estao no banco (dedup por whatsapp_message_id).
// Reusa processIncomingMessage do webhook — mesma logica de criar lead + msg.
//
// NOTA: endpoints /chat/find e /message/find seguem o padrao uazapi v2. Se a
// sua instancia usar nomes/campos diferentes, os erros aparecem em /admin/logs
// com o status+body bruto da uazapi para ajuste rapido.

const BACKFILL_WINDOW_MS = 48 * 60 * 60 * 1000; // 48h

async function uazFetch(url, path, token, body) {
  const res = await fetch(`${url}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", token },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`uazapi ${path} → ${res.status}: ${text.slice(0, 300)}`);
  }
  try { return JSON.parse(text); } catch { return null; }
}

function extractArray(data, ...keys) {
  if (Array.isArray(data)) return data;
  for (const k of keys) {
    if (Array.isArray(data?.[k])) return data[k];
  }
  return [];
}

function normalizeTimestampMs(raw) {
  const n = Number(raw) || 0;
  if (!n) return 0;
  // > 1e12 ja esta em ms; senao assume segundos Unix
  return n > 1e12 ? n : n * 1000;
}

async function runBackfill(instance, clinicId) {
  const url = instance.api_url.replace(/\/$/, "");
  const token = instance.session_key;
  const since = Date.now() - BACKFILL_WINDOW_MS;

  const stats = { chatsScanned: 0, msgsImported: 0, skippedExisting: 0, skippedOld: 0, errors: 0 };

  // 1. Lista chats recentes (ordenados por ultima mensagem)
  const chatsData = await uazFetch(url, "/chat/find", token, {
    sort: "-wa_lastMsgTimestamp",
    limit: 500,
    offset: 0,
  });
  const chats = extractArray(chatsData, "chats", "data", "items");
  stats.chatsScanned = chats.length;

  for (const chat of chats) {
    const chatId = chat.wa_chatid || chat.chatid || chat.id || chat.jid || "";
    if (!chatId || chatId.includes("@g.us")) continue; // pula grupos

    let messages;
    try {
      const msgsData = await uazFetch(url, "/message/find", token, {
        chatid: chatId,
        limit: 100,
        sort: "-messageTimestamp",
      });
      messages = extractArray(msgsData, "messages", "data", "items");
    } catch (err) {
      stats.errors++;
      await logServerError(err, { source: "backfill", step: "message/find", clinicId, chatId, level: "warning" });
      continue;
    }

    for (const m of messages) {
      try {
        if (m.fromMe === true) continue; // so inbound (leads recebidos)

        const tsMs = normalizeTimestampMs(m.messageTimestamp || m.timestamp || m.t);
        if (tsMs && tsMs < since) { stats.skippedOld++; continue; }

        const wamid = m.messageid || m.id || m.key?.id || null;
        if (!wamid) continue;

        // Dedup: ja existe no banco?
        const existing = await sbFetch(
          `lead_messages?whatsapp_message_id=eq.${encodeURIComponent(wamid)}&limit=1&select=id`,
          "GET"
        );
        if (existing?.[0]) { stats.skippedExisting++; continue; }

        // Monta payload no formato do webhook e reusa a logica oficial
        await processIncomingMessage({ message: m, chat }, clinicId);
        stats.msgsImported++;
      } catch (err) {
        stats.errors++;
        await logServerError(err, { source: "backfill", step: "process_message", clinicId, chatId, level: "warning" });
      }
    }
  }

  // Resumo (level info) — visivel em /admin/logs
  await logServerError(
    `Backfill concluido: ${stats.msgsImported} importadas, ${stats.skippedExisting} ja existiam, ${stats.skippedOld} fora da janela 48h, ${stats.errors} erros (${stats.chatsScanned} chats varridos)`,
    { source: "backfill", level: "info", clinicId, ...stats }
  );
}

// POST /api/admin/backfill-whatsapp — recupera leads/mensagens perdidos (48h)
router.post("/backfill-whatsapp", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const instances = await sbFetch(
      `whatsapp_instances?clinic_id=eq.${auth.clinicId}&limit=1&select=api_url,session_key,status`,
      "GET"
    );
    const instance = instances?.[0];
    if (!instance?.api_url || !instance?.session_key) {
      return res.status(422).json({ error: "Instância WhatsApp não configurada para esta clínica" });
    }

    // Responde imediato — backfill roda em background (pode levar minutos)
    res.status(202).json({
      ok: true,
      message: "Backfill iniciado em background. Acompanhe o resultado em /admin/logs (aba Erros, filtro Info).",
    });

    setImmediate(() => {
      runBackfill(instance, auth.clinicId).catch((err) =>
        logServerError(err, { source: "backfill", step: "run", clinicId: auth.clinicId })
      );
    });
  } catch (err) {
    console.error("[api-keys-admin] backfill error:", err.message);
    res.status(500).json({ error: "Falha ao iniciar backfill" });
  }
});

export default router;
