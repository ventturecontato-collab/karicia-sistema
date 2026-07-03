import { Router } from "express";
import crypto from "crypto";
import { logServerError } from "../lib/logServerError.js";
import { isUrlSafe } from "../lib/urlSafety.js";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const WEBHOOK_BASE_URL = process.env.WEBHOOK_BASE_URL || process.env.VITE_WEBHOOK_BASE_URL || "";

/** Fetch instance credentials from DB for media download */
async function getInstanceForClinic(clinicId) {
  const data = await sbFetch(
    `whatsapp_instances?clinic_id=eq.${clinicId}&limit=1&select=api_url,session_key`,
    "GET"
  );
  return data?.[0] || null;
}

/**
 * Busca foto de perfil WhatsApp via uazapi /chat/details e persiste em
 * leads.profile_picture_url. Fire-and-forget, nao bloqueia o webhook.
 * Sempre grava profile_picture_fetched_at (mesmo se imageUrl=null) pra
 * evitar retry infinito quando o contato nao tem foto publica.
 */
async function fetchProfilePicture(clinicId, leadId, phone) {
  try {
    const instance = await getInstanceForClinic(clinicId);
    if (!instance?.api_url || !instance?.session_key) return;

    const baseUrl = instance.api_url.replace(/\/$/, "");
    let number = String(phone || "").replace(/\D/g, "");
    // Brasil: prefixa DDI 55 se vier sem
    if (number.length === 10 || number.length === 11) number = "55" + number;
    if (!number) return;

    let imageUrl = null;
    try {
      const res = await fetch(`${baseUrl}/chat/details`, {
        method: "POST",
        headers: { "Content-Type": "application/json", token: instance.session_key },
        body: JSON.stringify({ number, preview: true }),
      });
      if (res.ok) {
        const data = await res.json();
        imageUrl = data?.imagePreview || data?.image || null;
      }
    } catch (e) {
      console.error("[webhook] /chat/details error:", e.message);
    }

    await sbFetch(`leads?id=eq.${leadId}`, "PATCH", {
      profile_picture_url: imageUrl,
      profile_picture_fetched_at: new Date().toISOString(),
    }).catch((e) => console.error("[webhook] profile pic update failed:", e.message));
  } catch (err) {
    console.error("[webhook] fetchProfilePicture error:", err.message);
  }
}

/**
 * Download decoded media from uazapi via POST /message/download.
 * Requires instance-level credentials (URL + token) from the DB.
 */
async function downloadMedia(apiUrl, token, whatsappMessageId, isAudio) {
  try {
    // Only send OpenAI key to validated external URLs
    const canSendKey = isUrlSafe(apiUrl);
    const res = await fetch(`${apiUrl}/message/download`, {
      method: "POST",
      headers: { token, "Content-Type": "application/json" },
      body: JSON.stringify({
        id: whatsappMessageId,
        return_link: true,
        generate_mp3: false,
        transcribe: isAudio && canSendKey && !!OPENAI_API_KEY,
        openai_apikey: isAudio && canSendKey ? OPENAI_API_KEY : undefined,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error("[webhook] /message/download failed:", res.status, err);
      return { fileURL: null, transcription: null };
    }
    const data = await res.json();
    console.log("[webhook] /message/download OK, hasFile:", !!data.fileURL, "hasTranscription:", !!data.transcription);
    return { fileURL: data.fileURL || null, transcription: data.transcription || null };
  } catch (err) {
    console.error("[webhook] downloadMedia error:", err);
    return { fileURL: null, transcription: null };
  }
}

/** Download media from URL and re-upload to Supabase Storage */
async function persistMedia(whatsappUrl, clinicId, leadId, fileId, extension, mimeType) {
  try {
    const res = await fetch(whatsappUrl);
    if (!res.ok) {
      console.error("[webhook] Failed to download media:", res.status);
      return null;
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    const storagePath = `${clinicId}/${leadId}/${fileId}.${extension}`;

    const uploadRes = await fetch(
      `${SUPABASE_URL}/storage/v1/object/whatsapp-media/${storagePath}`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": mimeType,
        },
        body: buffer,
      }
    );

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      console.error("[webhook] Storage upload failed:", err);
      return null;
    }

    const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/whatsapp-media/${storagePath}`;
    console.log("[webhook] Media persisted:", publicUrl);
    return publicUrl;
  } catch (err) {
    console.error("[webhook] persistMedia error:", err);
    return null;
  }
}

async function sbFetch(path, method, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: method === "POST" ? "return=representation" : "return=minimal",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.text();
    console.error(`[webhook] Supabase ${method} ${path} failed:`, err);
    // GET silenciosamente retorna null (leitura ausente e tratada nos callers).
    // POST/PATCH/DELETE LANCAM excecao — mutacoes que falham silenciosamente
    // sao a causa #1 de "mensagens sumindo": webhook respondia 200 OK enquanto
    // o INSERT do lead/msg falhava por RLS/constraint/timeout, e a uazapi
    // nunca tentava retry. Agora propaga pro handler que retorna 500.
    if (method !== "GET") {
      const wrapped = new Error(`Supabase ${method} ${path} failed: ${res.status} ${err}`);
      wrapped.supabaseStatus = res.status;
      wrapped.supabasePath = path;
      throw wrapped;
    }
    return null;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function normalizePhone(raw) {
  const digits = raw.replace(/@.*$/, "").replace(/\D/g, "");
  if (!digits) return "";

  // Already full format: 55 + DDD(2) + mobile(9) = 13 digits
  if (digits.length === 13 && digits.startsWith("55")) return digits;

  // 55 + DDD(2) + 8 digits = 12 digits — needs 9th digit for mobile
  if (digits.length === 12 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const number = digits.slice(4); // 8 digits
    // Landline prefixes (2, 3, 4, 5) — keep as-is
    if (/^[2345]/.test(number)) return digits;
    // Mobile without 9th digit — add it
    return "55" + ddd + "9" + number;
  }

  // DDD(2) + mobile(9) = 11 digits — add country code
  if (digits.length === 11) return "55" + digits;

  // DDD(2) + 8 digits = 10 digits — add 55 + possibly 9
  if (digits.length === 10) {
    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (number.startsWith("9") || number.startsWith("8") || number.startsWith("7")) {
      return "55" + ddd + "9" + number;
    }
    return "55" + digits;
  }

  return digits;
}

// GET — health check (sem dados sensiveis)
router.get("/", (_req, res) => {
  res.json({ ok: true, message: "Webhook endpoint active" });
});

// NOTA DE SEGURANCA (P0.2): o antigo GET /debug foi REMOVIDO. Ele era publico
// (sem auth), aceitava qualquer clinic_id (IDOR), vazava o api_url da instancia
// uazapi e RE-REGISTRAVA o webhook como efeito colateral de um GET (modificacao
// nao-autorizada / CSRF-able). A funcionalidade de consultar/registrar webhook
// ja existe de forma SEGURA via POST /api/uazapi (actions getWebhook/setWebhook),
// que passa por requireAuth + valida clinicId === req.auth.clinicId.

// ─── Background message processor ─────────────────────────────
// Exportado para reuso no backfill (recuperacao de mensagens perdidas).

export async function processIncomingMessage(payload, clinicId) {
  const msg = payload.message || {};
  const chat = payload.chat || {};

  const phone = normalizePhone(msg.sender_pn || msg.chatid || chat.wa_chatid || chat.phone || "");
  const rawContent = msg.text || msg.content || "";
  const whatsappMessageId = msg.messageid || msg.id || null;
  const pushName = msg.senderName || chat.wa_contactName || chat.name || phone;
  const msgType = (msg.messageType || "").toLowerCase();

  let content = typeof rawContent === "string" ? rawContent : "";
  let mediaUrl = null;
  let messageType = "text";

  const isAudio = msgType.includes("audio") || msgType === "ptt";
  const isImage = msgType.includes("image");
  const isVideo = msgType.includes("video");
  const isDocument = msgType.includes("document");

  if (isAudio || isImage || isVideo || isDocument) {
    const mediaData = typeof msg.content === "object" && msg.content !== null
      ? msg.content
      : typeof rawContent === "string" && rawContent.startsWith("{")
        ? (() => { try { return JSON.parse(rawContent); } catch { return null; } })()
        : null;

    if (mediaData) {
      mediaUrl = mediaData.URL || mediaData.url || null;
      const seconds = mediaData.seconds || 0;
      if (isAudio) {
        messageType = "audio";
        content = `Audio (${seconds}s)`;
      } else if (isImage) {
        messageType = "image";
        content = mediaData.caption || "Imagem";
      } else if (isVideo) {
        messageType = "video";
        content = `Video (${seconds}s)`;
      } else {
        messageType = "document";
        content = mediaData.fileName || "Documento";
      }
    }
  }

  if (!phone || (!content && !mediaUrl)) {
    console.log("[webhook] Skipped: no phone or content");
    return;
  }

  // Find lead by phone
  let leads = await sbFetch(
    `leads?clinic_id=eq.${clinicId}&phone=eq.${phone}&limit=1&select=*`,
    "GET"
  );
  let lead = leads?.[0];

  // Try alternate format (with/without 9th digit)
  if (!lead) {
    const alt = phone.length === 13 && phone.startsWith("55")
      ? phone.slice(0, 4) + phone.slice(5) // remove 9th digit → 12 digits
      : phone.length === 12 && phone.startsWith("55")
        ? phone.slice(0, 4) + "9" + phone.slice(4) // add 9th digit → 13 digits
        : null;
    if (alt) {
      leads = await sbFetch(
        `leads?clinic_id=eq.${clinicId}&phone=eq.${alt}&limit=1&select=*`,
        "GET"
      );
      lead = leads?.[0];
      if (lead) {
        // Fix the stored phone to the correct normalized format
        await sbFetch(`leads?id=eq.${lead.id}`, "PATCH", { phone }).catch(() => {});
      }
    }
  }

  // Fuzzy match (last 9 digits)
  if (!lead) {
    const short = phone.slice(-9);
    leads = await sbFetch(
      `leads?clinic_id=eq.${clinicId}&phone=ilike.*${short}&limit=1&select=*`,
      "GET"
    );
    lead = leads?.[0];
  }

  // Auto-create lead
  if (!lead) {
    // Resolve pipeline default da clinica + sua stage inicial
    const defaultPipelines = await sbFetch(
      `pipelines?clinic_id=eq.${clinicId}&is_default=eq.true&limit=1&select=id`,
      "GET"
    );
    const pipelineId = defaultPipelines?.[0]?.id || null;

    const initialStages = pipelineId
      ? await sbFetch(
          `pipeline_stages?pipeline_id=eq.${pipelineId}&stage_type=eq.initial&limit=1&select=name`,
          "GET"
        )
      : await sbFetch(
          `pipeline_stages?clinic_id=eq.${clinicId}&stage_type=eq.initial&limit=1&select=name`,
          "GET"
        );
    const initialStageName = initialStages?.[0]?.name || "Novo Lead";

    // FATAL: se a criacao do lead falhar, propaga pro handler retornar 500
    const created = await sbFetch("leads", "POST", {
      clinic_id: clinicId,
      pipeline_id: pipelineId,
      name: pushName,
      phone,
      source: "whatsapp",
      stage: initialStageName,
      status: "novo",
      priority: "media",
    });
    lead = created?.[0];
    if (lead) {
      // Best-effort: timeline e foto de perfil nao podem desfazer o lead criado
      try {
        await sbFetch("lead_timeline", "POST", {
          clinic_id: clinicId,
          lead_id: lead.id,
          event_type: "created",
          description: "Lead criado automaticamente via WhatsApp",
        });
      } catch (timelineErr) {
        await logServerError(timelineErr, {
          source: "webhook",
          step: "lead_timeline_created",
          leadId: lead.id,
          clinicId,
        });
      }
      console.log("[webhook] Auto-created lead:", lead.id);
      // Fire-and-forget: busca foto de perfil sem bloquear o webhook.
      fetchProfilePicture(clinicId, lead.id, phone).catch((e) =>
        console.error("[webhook] profile pic fetch failed:", e?.message),
      );
    }
  }

  if (!lead) {
    console.log("[webhook] Could not find/create lead for phone:", phone);
    return;
  }

  // Media: download from uazapi + persist to Storage
  let persistedMediaUrl = null;
  if (mediaUrl && whatsappMessageId && (isAudio || isImage || isVideo || isDocument)) {
    const instance = await getInstanceForClinic(clinicId);
    if (instance) {
      const apiUrl = instance.api_url.replace(/\/$/, "");
      const { fileURL, transcription } = await downloadMedia(apiUrl, instance.session_key, whatsappMessageId, isAudio);
      if (fileURL) {
        const ext = isAudio ? "ogg" : isImage ? "jpg" : isVideo ? "mp4" : "bin";
        const mimeMap = { ogg: "audio/ogg; codecs=opus", jpg: "image/jpeg", mp4: "video/mp4", bin: "application/octet-stream" };
        const fileId = crypto.randomUUID();
        const stored = await persistMedia(fileURL, clinicId, lead.id, fileId, ext, mimeMap[ext] || "application/octet-stream");
        if (stored) persistedMediaUrl = stored;
      }
      if (transcription) content = transcription;
    }
  }

  // Resolve reply reference
  let replyToMessageId = null;
  const contextInfo = msg.contextInfo || msg.context_info || {};
  const quotedMsgId = contextInfo.stanzaId || contextInfo.quotedStanzaId || msg.quotedMsgId || null;
  if (quotedMsgId) {
    const replyMsgs = await sbFetch(
      `lead_messages?whatsapp_message_id=eq.${quotedMsgId}&limit=1&select=id`,
      "GET"
    );
    if (replyMsgs?.[0]) replyToMessageId = replyMsgs[0].id;
  }

  // Insert message
  const insertData = {
    clinic_id: clinicId,
    lead_id: lead.id,
    direction: "inbound",
    content,
    message_type: messageType,
    channel: "whatsapp",
    status: "delivered",
    whatsapp_message_id: whatsappMessageId,
  };
  if (persistedMediaUrl) insertData.media_url = persistedMediaUrl;
  if (replyToMessageId) insertData.reply_to_message_id = replyToMessageId;

  // FATAL: insert da mensagem propaga em caso de erro — uazapi vai retentar
  // (esse e o INSERT mais critico do webhook; sem ele, a mensagem some)
  await sbFetch("lead_messages", "POST", insertData);

  // Best-effort: update do contador e timeline nao podem desfazer a msg
  try {
    await sbFetch(
      `leads?id=eq.${lead.id}`,
      "PATCH",
      {
        last_interaction_at: new Date().toISOString(),
        unread_messages: (lead.unread_messages || 0) + 1,
      }
    );
  } catch (updateErr) {
    await logServerError(updateErr, {
      source: "webhook",
      step: "lead_unread_update",
      leadId: lead.id,
      clinicId,
    });
  }

  try {
    await sbFetch("lead_timeline", "POST", {
      clinic_id: clinicId,
      lead_id: lead.id,
      event_type: "message_received",
      description: content.substring(0, 100),
    });
  } catch (timelineErr) {
    await logServerError(timelineErr, {
      source: "webhook",
      step: "lead_timeline_received",
      leadId: lead.id,
      clinicId,
    });
  }

  console.log("[webhook] Message saved for lead:", lead.id);
}

async function processOutgoingMessage(payload, clinicId) {
  const msg = payload.message || {};
  const chat = payload.chat || {};

  const phone = normalizePhone(msg.chatid || chat.wa_chatid || chat.phone || msg.sender_pn || "");
  const rawContent = msg.text || msg.content || "";
  const whatsappMessageId = msg.messageid || msg.id || null;
  const msgType = (msg.messageType || "").toLowerCase();

  let content = typeof rawContent === "string" ? rawContent : "";
  let mediaUrl = null;
  let messageType = "text";

  const isAudio = msgType.includes("audio") || msgType === "ptt";
  const isImage = msgType.includes("image");
  const isVideo = msgType.includes("video");
  const isDocument = msgType.includes("document");

  if (isAudio || isImage || isVideo || isDocument) {
    const mediaData = typeof msg.content === "object" && msg.content !== null
      ? msg.content
      : typeof rawContent === "string" && rawContent.startsWith("{")
        ? (() => { try { return JSON.parse(rawContent); } catch { return null; } })()
        : null;

    if (mediaData) {
      mediaUrl = mediaData.URL || mediaData.url || null;
      const seconds = mediaData.seconds || 0;
      if (isAudio) { messageType = "audio"; content = `Audio (${seconds}s)`; }
      else if (isImage) { messageType = "image"; content = mediaData.caption || "Imagem"; }
      else if (isVideo) { messageType = "video"; content = `Video (${seconds}s)`; }
      else { messageType = "document"; content = mediaData.fileName || "Documento"; }
    }
  }

  if (!phone || (!content && !mediaUrl)) {
    console.log("[webhook] Skipped outgoing: no phone or content");
    return;
  }

  // Deduplication nivel 1: mesma whatsapp_message_id ja inserida
  if (whatsappMessageId) {
    const existing = await sbFetch(
      `lead_messages?whatsapp_message_id=eq.${whatsappMessageId}&clinic_id=eq.${clinicId}&limit=1&select=id`,
      "GET"
    );
    if (existing?.[0]) {
      console.log("[webhook] Outgoing message already exists, skipping:", whatsappMessageId);
      return;
    }
  }

  // Deduplication nivel 2 (fallback pra midia): quando a app manda video/
  // imagem/doc, o client ja insere a linha com caption = "teste" mas o
  // webhook chega com content = "Video (Xs)" — dedup por content nao bate.
  // Se houver qualquer outbound do MESMO tipo de midia pra este lead nos
  // ultimos 15s, assumimos que ja foi inserido pelo client.
  if (messageType !== "text") {
    const recentCutoff = new Date(Date.now() - 15000).toISOString();
    const leadsForPhone = await sbFetch(
      `leads?clinic_id=eq.${clinicId}&phone=eq.${phone}&limit=1&select=id`,
      "GET"
    );
    const leadIdForDedup = leadsForPhone?.[0]?.id;
    if (leadIdForDedup) {
      const recent = await sbFetch(
        `lead_messages?lead_id=eq.${leadIdForDedup}&direction=eq.outbound&message_type=eq.${messageType}&created_at=gte.${recentCutoff}&limit=1&select=id`,
        "GET"
      );
      if (recent?.[0]) {
        console.log(`[webhook] Recent outbound ${messageType} already exists (last 15s), skipping`);
        return;
      }
    }
  }

  // Find lead by phone
  let leads = await sbFetch(
    `leads?clinic_id=eq.${clinicId}&phone=eq.${phone}&limit=1&select=*`,
    "GET"
  );
  let lead = leads?.[0];

  // Fuzzy match (last 9 digits)
  if (!lead) {
    const short = phone.slice(-9);
    const allLeads = await sbFetch(
      `leads?clinic_id=eq.${clinicId}&select=id,phone`,
      "GET"
    );
    lead = allLeads?.find((l) => l.phone && l.phone.slice(-9) === short);
    if (lead) {
      // Refetch full lead
      const full = await sbFetch(`leads?id=eq.${lead.id}&limit=1&select=*`, "GET");
      lead = full?.[0] || null;
    }
  }

  if (!lead) {
    console.log("[webhook] No lead found for outgoing message to:", phone);
    return;
  }

  // Fallback deduplication: check by content + lead + time window (30s)
  const cutoff = new Date(Date.now() - 30000).toISOString();
  const byContent = await sbFetch(
    `lead_messages?lead_id=eq.${lead.id}&direction=eq.outbound&content=eq.${encodeURIComponent(content)}&created_at=gte.${cutoff}&limit=1&select=id`,
    "GET"
  );
  if (byContent?.[0]) {
    console.log("[webhook] Outgoing message matched by content+time, skipping");
    return;
  }

  // Insert message as outbound
  const insertData = {
    clinic_id: clinicId,
    lead_id: lead.id,
    direction: "outbound",
    content,
    message_type: messageType,
    channel: "whatsapp",
    status: "sent",
    whatsapp_message_id: whatsappMessageId,
  };
  if (mediaUrl) insertData.media_url = mediaUrl;

  await sbFetch("lead_messages", "POST", insertData);

  // Update lead last_interaction_at (but NOT unread_messages)
  await sbFetch(
    `leads?id=eq.${lead.id}`,
    "PATCH",
    { last_interaction_at: new Date().toISOString() }
  );

  console.log("[webhook] Outgoing message saved for lead:", lead.id);
}

async function processStatusUpdate(payload, clinicId) {
  const evt = payload.event || {};
  const statusType = (evt.Type || payload.state || "").toLowerCase();
  const messageIds = evt.MessageIDs || [];
  const statusMap = { sent: "sent", delivered: "delivered", read: "read" };
  const newStatus = statusMap[statusType];

  if (newStatus && messageIds.length > 0) {
    for (const msgId of messageIds) {
      // Status updates sao best-effort — se falhar, perdemos so o
      // marcador visual de leitura, mas a mensagem em si esta intacta
      try {
        await sbFetch(
          `lead_messages?whatsapp_message_id=eq.${msgId}`,
          "PATCH",
          { status: newStatus }
        );
      } catch (statusErr) {
        await logServerError(statusErr, {
          source: "webhook",
          step: "message_status_update",
          whatsappMessageId: msgId,
          newStatus,
          clinicId,
        });
      }
    }
    console.log("[webhook] Status update:", statusType, "for", messageIds.length, "messages");
  }
}

// POST — receive webhook from uazapi
router.post("/", async (req, res) => {
  // Authenticate webhook requests via shared secret.
  // IMPORTANTE: o secret só é validado QUANDO a request o fornece. Clínicas
  // já registraram a URL na uazapi SEM o secret — exigir secret obrigatório
  // bloqueava 100% dos webhooks (leads novos paravam de chegar). Portanto:
  // - secret fornecido na request → valida (timing-safe), 401 se não bater;
  // - secret NÃO fornecido → aceita (compat). O endurecimento para tornar o
  //   secret obrigatório deve ser feito SÓ depois de re-registrar todas as
  //   instâncias uazapi com ?secret=, fora deste hotfix.
  const webhookSecret = process.env.WEBHOOK_SECRET;
  if (webhookSecret) {
    const provided = req.get("x-webhook-secret") || req.query.secret || "";
    if (provided) {
      const expected = Buffer.from(webhookSecret);
      const providedBuf = Buffer.from(String(provided));
      if (
        providedBuf.length !== expected.length ||
        !crypto.timingSafeEqual(providedBuf, expected)
      ) {
        return res.status(401).json({ error: "Unauthorized" });
      }
    }
  }

  const clinicId = req.query.clinic_id;
  if (!clinicId) {
    return res.status(400).json({ error: "clinic_id required" });
  }

  const payload = req.body;
  const eventType = payload?.EventType || "";
  const msg = payload?.message || {};
  const chatId = msg.chatid || payload?.chat?.wa_chatid || "";

  console.log("[webhook] Received:", JSON.stringify({ EventType: eventType, fromMe: msg.fromMe, sender: msg.sender_pn, chatid: chatId, messageType: msg.messageType, text: (msg.text || "").substring(0, 50) }));

  // Quick rejections — respond synchronously
  if (eventType === "messages" && chatId.includes("@g.us")) {
    return res.json({ ok: true, skipped: "group message" });
  }

  // Responde 200 IMEDIATO e processa em background. Isto e critico para
  // estabilidade: processar de forma sincrona (await) antes de responder
  // fazia o webhook demorar (download de midia + transcricao de audio via
  // OpenAI levam segundos), estourando o timeout da uazapi → retry/leads
  // travados. O anti-perda da Fase A continua via logServerError (erros
  // vao para error_logs / /admin/logs), so abrimos mao do auto-retry 500.
  res.json({ ok: true, queued: true });

  if (eventType === "messages" && msg.fromMe === true) {
    // Outgoing: delay 2s evita duplicar com useSendMessage do front
    setTimeout(() => {
      processOutgoingMessage(payload, clinicId).catch((err) =>
        logServerError(err, { source: "webhook", step: "outgoing", clinicId, chatId, eventType })
      );
    }, 2000);
    return;
  }

  setImmediate(async () => {
    try {
      if (eventType === "messages") {
        await processIncomingMessage(payload, clinicId);
      } else if (eventType === "messages_update") {
        await processStatusUpdate(payload, clinicId);
      }
    } catch (err) {
      await logServerError(err, {
        source: "webhook",
        step: eventType === "messages" ? "incoming" : "status_update",
        clinicId,
        chatId,
        eventType,
        messageType: msg.messageType,
        supabaseStatus: err?.supabaseStatus,
        supabasePath: err?.supabasePath,
      });
    }
  });
});

export default router;
