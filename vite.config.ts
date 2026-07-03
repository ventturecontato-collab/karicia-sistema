import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import crypto from "crypto";
import { componentTagger } from "lovable-tagger";

/** Fetch WhatsApp instance credentials from DB for a given clinic */
async function fetchUazapiInstance(clinicId: string): Promise<{ api_url: string; session_key: string } | null> {
  const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
  const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/whatsapp_instances?clinic_id=eq.${encodeURIComponent(clinicId)}&limit=1&select=api_url,session_key`,
    { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.[0] || null;
}

/** Vite plugin — local proxy for uazapi (replaces Supabase Edge Function) */
function uazapiProxy(): Plugin {
  return {
    name: "uazapi-proxy",
    configureServer(server) {
      server.middlewares.use("/api/uazapi", async (req, res) => {
        if (req.method === "OPTIONS") {
          res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" });
          res.end();
          return;
        }

        let body = "";
        for await (const chunk of req) body += chunk;

        try {
          const { action, clinicId, ...params } = JSON.parse(body);

          if (!clinicId) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "clinicId is required" }));
            return;
          }

          // Fetch credentials server-side
          const instance = await fetchUazapiInstance(clinicId);
          if (!instance) {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Instância WhatsApp não configurada" }));
            return;
          }

          const url = instance.api_url.replace(/\/$/, "");
          const hdrs: Record<string, string> = { "Content-Type": "application/json", token: instance.session_key };
          let uazRes: Response;

          switch (action) {
            case "connect":
              uazRes = await fetch(`${url}/instance/connect`, { method: "POST", headers: hdrs });
              break;
            case "status":
              uazRes = await fetch(`${url}/instance/status`, { method: "GET", headers: hdrs });
              break;
            case "disconnect":
              uazRes = await fetch(`${url}/instance/disconnect`, { method: "POST", headers: hdrs });
              break;
            case "sendText": {
              const sendTextBody: Record<string, unknown> = { number: params.number, text: params.text };
              if (params.replyid) sendTextBody.replyid = params.replyid;
              uazRes = await fetch(`${url}/send/text`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify(sendTextBody),
              });
              break;
            }
            case "sendImage":
              uazRes = await fetch(`${url}/send/image`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify({ number: params.number, imageUrl: params.url, caption: params.caption || "" }),
              });
              break;
            case "sendMedia": {
              // uazapi /send/media — campos oficiais: number, type, file,
              // text (caption), docName (so pra document), mimetype, replyid.
              // `file` aceita URL http(s) OU data URI base64 — preferimos URL
              // (body ~200B vs ~20MB em base64 de video).
              const media = (params.media as string) || "";
              const isUrl = /^https?:\/\//i.test(media);
              const fileData = isUrl
                ? media
                : media.includes(",")
                  ? media
                  : `data:${params.mimetype || "application/octet-stream"};base64,${media}`;
              const sendMediaBody: Record<string, unknown> = {
                number: params.number,
                file: fileData,
                type: params.type,
                mimetype: params.mimetype,
                text: params.caption || "",
              };
              if (params.type === "document" && params.fileName) {
                sendMediaBody.docName = params.fileName;
              }
              if (params.replyid) sendMediaBody.replyid = params.replyid;
              uazRes = await fetch(`${url}/send/media`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify(sendMediaBody),
              });
              break;
            }
            case "reactMessage":
              uazRes = await fetch(`${url}/message/react`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify({ number: params.number, text: params.emoji, id: params.messageId }),
              });
              break;
            case "checkNumber":
              uazRes = await fetch(`${url}/chat/check`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify({ numbers: params.numbers }),
              });
              break;
            case "setWebhook":
              uazRes = await fetch(`${url}/webhook`, {
                method: "POST", headers: hdrs,
                body: JSON.stringify({ url: params.webhookUrl, enabled: true, events: ["messages", "messages_update"] }),
              });
              break;
            default:
              res.writeHead(400, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: `Ação desconhecida: ${action}` }));
              return;
          }

          const data = await uazRes.text();
          if (action === "sendMedia") {
            console.log("[proxy] sendMedia response:", uazRes.status, data.substring(0, 500));
          }
          res.writeHead(uazRes.status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          res.end(data);
        } catch (err: any) {
          console.error("[proxy] Error in action:", err.message);
          res.writeHead(500, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          res.end(JSON.stringify({ error: "Internal server error" }));
        }
      });
    },
  };
}

/** Vite plugin — local webhook receiver for uazapi (replaces Supabase whatsapp-webhook Edge Function) */
function webhookReceiver(): Plugin {
  // Credentials from environment variables
  const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
  const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";

  /** Fetch instance credentials from DB for a given clinic */
  async function getInstanceForClinic(clinicId: string): Promise<{ api_url: string; session_key: string } | null> {
    const data = await sbFetch(
      `whatsapp_instances?clinic_id=eq.${clinicId}&limit=1&select=api_url,session_key`,
      "GET"
    );
    return data?.[0] || null;
  }

  /**
   * Download decoded media from uazapi (WhatsApp CDN URLs are encrypted).
   * Uses POST /message/download to get a playable file URL + optional transcription.
   */
  async function downloadMedia(
    apiUrl: string,
    token: string,
    whatsappMessageId: string,
    isAudio: boolean
  ): Promise<{ fileURL: string | null; transcription: string | null }> {
    try {
      const res = await fetch(`${apiUrl}/message/download`, {
        method: "POST",
        headers: { token, "Content-Type": "application/json" },
        body: JSON.stringify({
          id: whatsappMessageId,
          return_link: true,
          generate_mp3: false,
          transcribe: isAudio && !!OPENAI_API_KEY,
          openai_apikey: isAudio ? OPENAI_API_KEY : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        console.error("[webhook] /message/download failed:", res.status, err);
        return { fileURL: null, transcription: null };
      }
      const data = await res.json() as { fileURL?: string; transcription?: string };
      console.log("[webhook] /message/download OK:", data.fileURL?.substring(0, 80), data.transcription?.substring(0, 50));
      return { fileURL: data.fileURL || null, transcription: data.transcription || null };
    } catch (err) {
      console.error("[webhook] downloadMedia error:", err);
      return { fileURL: null, transcription: null };
    }
  }

  /** Download media from WhatsApp CDN and re-upload to Supabase Storage */
  async function persistMedia(
    whatsappUrl: string,
    clinicId: string,
    leadId: string,
    fileId: string,
    extension: string,
    mimeType: string
  ): Promise<string | null> {
    try {
      const res = await fetch(whatsappUrl);
      if (!res.ok) {
        console.error("[webhook] Failed to download media:", res.status);
        return null;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      // Use explicit mimeType instead of CDN's content-type (WhatsApp returns application/octet-stream)
      const contentType = mimeType;

      const storagePath = `${clinicId}/${leadId}/${fileId}.${extension}`;
      const uploadRes = await fetch(
        `${SUPABASE_URL}/storage/v1/object/whatsapp-media/${storagePath}`,
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            "Content-Type": contentType,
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

  async function sbFetch(path: string, method: string, body?: unknown) {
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
      return null;
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  function normalizePhone(raw: string): string {
    return raw.replace(/@.*$/, "").replace(/\D/g, "");
  }

  return {
    name: "webhook-receiver",
    configureServer(server) {
      server.middlewares.use("/api/whatsapp-webhook", async (req, res) => {
        // Parse clinic_id from query string
        const urlObj = new URL(req.url || "", `http://${req.headers.host}`);
        const clinicId = urlObj.searchParams.get("clinic_id");

        if (req.method === "GET") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true, message: "Webhook endpoint active" }));
          return;
        }

        let body = "";
        for await (const chunk of req) body += chunk;

        try {
          const payload = JSON.parse(body);
          console.log("[webhook] Received:", payload.EventType || "unknown", "| fromMe:", payload.message?.fromMe);

          if (!clinicId) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "clinic_id required" }));
            return;
          }

          // uazapi v2 real payload format:
          // EventType: "messages" | "messages_update"
          // message: { chatid, text, content, fromMe, messageid, senderName, sender_pn, messageType, ... }
          // chat: { phone, name, wa_contactName, imagePreview, wa_chatid, ... }
          // event: { Type: "Delivered"|"Read", MessageIDs: [...], Sender, ... } (for messages_update)

          const eventType = payload.EventType || "";
          const msg = payload.message || {};
          const chat = payload.chat || {};

          if (eventType === "messages") {
            // Skip messages sent by us (fromMe)
            if (msg.fromMe === true) {
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ ok: true, skipped: "fromMe" }));
              return;
            }

            // Skip group messages
            const chatId = msg.chatid || chat.wa_chatid || "";
            if (chatId.includes("@g.us")) {
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ ok: true, skipped: "group message" }));
              return;
            }

            // Extract phone — for direct messages, chatid is the sender's number
            // sender_pn has format "5534999999999@s.whatsapp.net", chat.phone has "+55 34 9999-9999"
            const phone = normalizePhone(msg.sender_pn || chatId || chat.phone || "");
            const rawContent = msg.text || msg.content || "";
            const whatsappMessageId = msg.messageid || msg.id || null;
            const pushName = msg.senderName || chat.wa_contactName || chat.name || phone;
            const msgType = (msg.messageType || "").toLowerCase();

            // Handle media messages (audio, image, video, document)
            // uazapi v2 sends messageType like "AudioMessage", "ImageMessage", "DocumentMessage", "VideoMessage"
            // and msg.content is already a parsed object {URL, mimetype, seconds, PTT, ...}
            let content = typeof rawContent === "string" ? rawContent : "";
            let mediaUrl: string | null = null;
            let messageType = "text";

            const isAudio = msgType.includes("audio") || msgType === "ptt";
            const isImage = msgType.includes("image");
            const isVideo = msgType.includes("video");
            const isDocument = msgType.includes("document");

            if (isAudio || isImage || isVideo || isDocument) {
              // msg.content is already an object for media messages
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
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ ok: true, skipped: "no phone or content" }));
              return;
            }

            // Find lead by phone
            let leads = await sbFetch(
              `leads?clinic_id=eq.${clinicId}&phone=eq.${phone}&limit=1&select=*`,
              "GET"
            );
            let lead = leads?.[0];

            // Try fuzzy match (last 9 digits)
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
                : null;
              const initialStageName = initialStages?.[0]?.name || "Novo Lead";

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
                await sbFetch("lead_timeline", "POST", {
                  clinic_id: clinicId,
                  lead_id: lead.id,
                  event_type: "created",
                  description: "Lead criado automaticamente via WhatsApp",
                });
                console.log("[webhook] Auto-created lead:", lead.name, phone);
              }
            }

            if (!lead) {
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ ok: true, error: "could not find/create lead" }));
              return;
            }

            // For media messages: use uazapi /message/download to get decoded file + transcription
            let persistedMediaUrl: string | null = null;
            if (mediaUrl && whatsappMessageId && (isAudio || isImage || isVideo || isDocument)) {
              const instance = await getInstanceForClinic(clinicId);
              const instanceUrl = instance?.api_url?.replace(/\/$/, "") || "";
              const instanceToken = instance?.session_key || "";
              const { fileURL, transcription } = instanceUrl
                ? await downloadMedia(instanceUrl, instanceToken, whatsappMessageId, isAudio)
                : { fileURL: null, transcription: null };
              if (fileURL) {
                // Download decoded file from uazapi and persist to Supabase Storage
                const ext = isAudio ? "ogg" : isImage ? "jpg" : isVideo ? "mp4" : "bin";
                const mimeMap: Record<string, string> = {
                  ogg: "audio/ogg; codecs=opus",
                  jpg: "image/jpeg",
                  mp4: "video/mp4",
                  bin: "application/octet-stream",
                };
                const fileId = crypto.randomUUID();
                const stored = await persistMedia(fileURL, clinicId, lead.id, fileId, ext, mimeMap[ext] || "application/octet-stream");
                if (stored) {
                  persistedMediaUrl = stored;
                }
              }
              // Use transcription as content if available
              if (transcription) {
                content = transcription;
              }
            }

            // Resolve reply (quote) reference
            let replyToMessageId: string | null = null;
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
            const insertData: Record<string, unknown> = {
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

            const inserted = await sbFetch("lead_messages", "POST", insertData);
            const insertedId = inserted?.[0]?.id;

            // Update lead
            await sbFetch(
              `leads?id=eq.${lead.id}`,
              "PATCH",
              {
                last_interaction_at: new Date().toISOString(),
                unread_messages: (lead.unread_messages || 0) + 1,
              }
            );

            // Timeline
            await sbFetch("lead_timeline", "POST", {
              clinic_id: clinicId,
              lead_id: lead.id,
              event_type: "message_received",
              description: content.substring(0, 100),
            });

            console.log("[webhook] Message saved from", pushName, phone, ":", content.substring(0, 50));

          } else if (eventType === "messages_update") {
            // Status update — uazapi v2 sends event.Type and event.MessageIDs
            const evt = payload.event || {};
            const statusType = (evt.Type || payload.state || "").toLowerCase();
            const messageIds: string[] = evt.MessageIDs || [];
            const statusMap: Record<string, string> = { sent: "sent", delivered: "delivered", read: "read" };
            const newStatus = statusMap[statusType];

            if (newStatus && messageIds.length > 0) {
              for (const msgId of messageIds) {
                await sbFetch(
                  `lead_messages?whatsapp_message_id=eq.${msgId}`,
                  "PATCH",
                  { status: newStatus }
                );
              }
              console.log("[webhook] Status update:", statusType, "for", messageIds.length, "messages");
            }
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch (err: any) {
          console.error("[webhook] Error:", err);
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    allowedHosts: [".ngrok-free.dev", ".ngrok.io", ".ngrok-free.app"],
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), uazapiProxy(), webhookReceiver(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
