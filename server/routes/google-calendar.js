import { Router } from "express";
import { google } from "googleapis";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || "";

// Fail-loud se env vars de Google nao estiverem configuradas. Sem isso,
// refresh e push silenciam com erros crípticos e o cliente nunca ve o evento.
{
  const REQUIRED = { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI };
  const missing = Object.entries(REQUIRED).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    console.error(
      `[gcal] MISSING ENV VARS: ${missing.join(", ")} — Google Calendar sync NAO vai funcionar`
    );
  }
}

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
];

// ─── Helpers ───────────────────────────────────────────────

function makeOAuth2Client(tokens) {
  const client = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
  if (tokens) client.setCredentials(tokens);
  return client;
}

async function sbFetch(path, method = "GET", body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: method === "POST" ? "return=representation" : method === "PATCH" ? "return=representation" : undefined,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase ${method} ${path}: ${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

async function getIntegration(clinicId) {
  const rows = await sbFetch(
    `google_calendar_integrations?clinic_id=eq.${clinicId}&limit=1`
  );
  return rows?.[0] || null;
}

async function refreshTokenIfNeeded(integration) {
  // Se token_expiry for NULL/invalido, new Date() vira "Invalid Date" e
  // .getTime() retorna NaN — comparacao com NaN sempre false, entao o refresh
  // nao acontecia e a proxima chamada ao Google caía com 401. Forca refresh
  // nesses casos.
  const expiryRaw = integration.token_expiry;
  const expiryMs = expiryRaw ? new Date(expiryRaw).getTime() : NaN;
  const needsRefresh = !Number.isFinite(expiryMs) || Date.now() >= expiryMs - 60_000;
  if (!needsRefresh) return integration;

  if (!integration.refresh_token) {
    console.error("[gcal] No refresh_token for clinic:", integration.clinic_id);
    throw new Error("refresh_token ausente — cliente precisa reconectar o Google Calendar");
  }

  const client = makeOAuth2Client({
    access_token: integration.access_token,
    refresh_token: integration.refresh_token,
  });

  try {
    const { credentials } = await client.refreshAccessToken();

    await sbFetch(
      `google_calendar_integrations?id=eq.${integration.id}`,
      "PATCH",
      {
        access_token: credentials.access_token,
        token_expiry: new Date(credentials.expiry_date).toISOString(),
        updated_at: new Date().toISOString(),
      }
    );

    return {
      ...integration,
      access_token: credentials.access_token,
      token_expiry: new Date(credentials.expiry_date).toISOString(),
    };
  } catch (err) {
    // If refresh fails (user revoked access), mark integration as disconnected
    if (err.response?.status === 401 || err.message?.includes("invalid_grant")) {
      console.error("[gcal] Access revoked for clinic:", integration.clinic_id);
      await sbFetch(
        `google_calendar_integrations?id=eq.${integration.id}`,
        "PATCH",
        { sync_enabled: false, updated_at: new Date().toISOString() }
      );
    }
    throw err;
  }
}

// Get all calendars where the user is owner (not just "primary")
async function getOwnerCalendars(calendarClient) {
  try {
    const res = await calendarClient.calendarList.list();
    const owned = (res.data.items || [])
      .filter((c) => c.accessRole === "owner")
      .map((c) => c.id);
    return owned.length > 0 ? owned : ["primary"];
  } catch (err) {
    console.error("[gcal] Failed to list calendars:", err.message);
    return ["primary"];
  }
}

function getCalendarClient(integration) {
  const client = makeOAuth2Client({
    access_token: integration.access_token,
    refresh_token: integration.refresh_token,
  });
  return google.calendar({ version: "v3", auth: client });
}

// ─── Core Sync Logic (reusable) ─────────────────────────────

async function processGoogleEvents(events, clinicId, calendarId, isFullSync = false) {
  let created = 0;
  let updated = 0;
  let cancelled = 0;

  for (const event of events) {
    if (!event.id) continue;

    const venttureId = event.extendedProperties?.private?.ventture_id;

    if (event.status === "cancelled") {
      const existing = await sbFetch(
        `appointments?google_event_id=eq.${event.id}&clinic_id=eq.${clinicId}&limit=1`
      );
      if (existing?.[0] && existing[0].status !== "cancelada") {
        await sbFetch(`appointments?id=eq.${existing[0].id}`, "PATCH", {
          status: "cancelada",
          cancelled_at: new Date().toISOString(),
          cancellation_reason: "Cancelado no Google Calendar",
        });
        cancelled++;
      }
      continue;
    }

    if (!event.start?.dateTime) continue; // skip all-day events

    const startDt = new Date(event.start.dateTime);
    const endDt = event.end?.dateTime ? new Date(event.end.dateTime) : null;
    const durationMin = endDt ? Math.round((endDt.getTime() - startDt.getTime()) / 60000) : 30;

    const existing = await sbFetch(
      `appointments?google_event_id=eq.${event.id}&clinic_id=eq.${clinicId}&limit=1`
    );

    if (existing?.[0]) {
      if (existing[0].sync_source === "google") {
        await sbFetch(`appointments?id=eq.${existing[0].id}`, "PATCH", {
          date: startDt.toISOString(),
          duration_minutes: durationMin,
          title: event.summary || null,
          reason: event.summary || null,
          internal_notes: event.description || null,
          updated_at: new Date().toISOString(),
        });
        updated++;
      }
    } else if (!venttureId || isFullSync) {
      // Antes de importar como NOVO, checa se ja existe um appointment no
      // mesmo horario (+/- 1 min) e mesmo calendar pra evitar duplicata
      // quando o Google perde o ventture_id em extendedProperties (cenario
      // raro mas acontece: movimentar evento, compartilhar calendario etc).
      const startIso = startDt.toISOString();
      const windowStart = new Date(startDt.getTime() - 60_000).toISOString();
      const windowEnd = new Date(startDt.getTime() + 60_000).toISOString();
      const possibleDup = await sbFetch(
        `appointments?clinic_id=eq.${clinicId}&google_calendar_id=eq.${calendarId}&date=gte.${windowStart}&date=lte.${windowEnd}&limit=1&select=id,google_event_id`
      );
      if (possibleDup?.[0]) {
        // Vincula o event ao appointment existente em vez de criar duplicata
        await sbFetch(`appointments?id=eq.${possibleDup[0].id}`, "PATCH", {
          google_event_id: event.id,
          updated_at: new Date().toISOString(),
        });
        updated++;
        continue;
      }

      // On full sync (after account switch), import ALL events including ones
      // that have ventture_id from a previous sync cycle — they were already
      // detached from appointments when the account was switched
      await sbFetch("appointments", "POST", {
        clinic_id: clinicId,
        patient_id: null,
        date: startIso,
        duration_minutes: durationMin,
        status: "agendada",
        title: event.summary || null,
        reason: event.summary || "Evento Google Calendar",
        internal_notes: event.description || null,
        google_event_id: event.id,
        google_calendar_id: calendarId,
        sync_source: "google",
      });
      created++;
    }
  }

  return { created, updated, cancelled };
}

async function fetchEventsWithSync(calendar, calendarId, syncToken) {
  const params = {
    calendarId,
    maxResults: 250,
    singleEvents: true,
    orderBy: "startTime",
  };

  if (syncToken) {
    params.syncToken = syncToken;
  } else {
    const now = new Date();
    params.timeMin = new Date(now.getTime() - 30 * 86400000).toISOString();
    params.timeMax = new Date(now.getTime() + 90 * 86400000).toISOString();
  }

  let events = [];
  let nextSyncToken = null;
  let pageToken = null;

  do {
    try {
      const listParams = { ...params };
      if (pageToken) listParams.pageToken = pageToken;

      const response = await calendar.events.list(listParams);
      events = events.concat(response.data.items || []);
      pageToken = response.data.nextPageToken;
      nextSyncToken = response.data.nextSyncToken;
    } catch (syncErr) {
      if (syncErr.code === 410) {
        console.log("[gcal] Sync token expired, doing full sync");
        delete params.syncToken;
        const now = new Date();
        params.timeMin = new Date(now.getTime() - 30 * 86400000).toISOString();
        params.timeMax = new Date(now.getTime() + 90 * 86400000).toISOString();
        const response = await calendar.events.list(params);
        events = response.data.items || [];
        nextSyncToken = response.data.nextSyncToken;
        pageToken = null;
      } else {
        throw syncErr;
      }
    }
  } while (pageToken);

  return { events, nextSyncToken };
}

/**
 * Incremental sync for a single clinic — pulls events from Google and upserts appointments.
 * Used by: OAuth callback (initial), push handler, manual sync, and polling.
 */
async function doIncrementalSync(clinicId) {
  let integration = await getIntegration(clinicId);
  if (!integration || !integration.sync_enabled) return null;

  integration = await refreshTokenIfNeeded(integration);
  const calendar = getCalendarClient(integration);

  // Sync ALL calendars where user is owner (not just "primary")
  const calendarIds = await getOwnerCalendars(calendar);
  console.log(`[gcal] Syncing ${calendarIds.length} calendar(s) for ${clinicId}:`, calendarIds.map((id) => id.length > 30 ? id.slice(0, 15) + "..." : id));

  const isFullSync = !integration.sync_token;
  let totalCreated = 0;
  let totalUpdated = 0;
  let totalCancelled = 0;
  let totalEvents = 0;

  for (const calId of calendarIds) {
    try {
      // Use sync_token only for the primary calendar (others always do full sync)
      const syncToken = calId === (integration.calendar_id || "primary") ? integration.sync_token : null;
      const { events, nextSyncToken } = await fetchEventsWithSync(calendar, calId, syncToken);

      totalEvents += events.length;
      const result = await processGoogleEvents(events, clinicId, calId, isFullSync || !syncToken);

      totalCreated += result.created;
      totalUpdated += result.updated;
      totalCancelled += result.cancelled;

      // Store sync_token only for primary calendar
      if (nextSyncToken && calId === (integration.calendar_id || "primary")) {
        await sbFetch(
          `google_calendar_integrations?id=eq.${integration.id}`,
          "PATCH",
          {
            sync_token: nextSyncToken,
            last_sync_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        );
      }
    } catch (calErr) {
      console.error(`[gcal] Error syncing calendar ${calId}:`, calErr.message);
    }
  }

  // Update last_sync_at even if no sync_token changed
  await sbFetch(
    `google_calendar_integrations?id=eq.${integration.id}`,
    "PATCH",
    { last_sync_at: new Date().toISOString(), updated_at: new Date().toISOString() }
  );

  return { created: totalCreated, updated: totalUpdated, cancelled: totalCancelled, total_events: totalEvents };
}

// ─── Push Channel Registration ──────────────────────────────

async function registerPushChannel(clinicId) {
  let integration = await getIntegration(clinicId);
  if (!integration) return;

  integration = await refreshTokenIfNeeded(integration);
  const calendar = getCalendarClient(integration);

  const webhookBase = process.env.WEBHOOK_BASE_URL || process.env.VITE_WEBHOOK_BASE_URL || GOOGLE_REDIRECT_URI.replace(/\/api\/gcal\/callback$/, "");
  const channelId = `gcal-${clinicId}-${Date.now()}`;

  const response = await calendar.events.watch({
    calendarId: integration.calendar_id || "primary",
    requestBody: {
      id: channelId,
      type: "web_hook",
      address: `${webhookBase}/api/gcal/push`,
      expiration: String(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await sbFetch(
    `google_calendar_integrations?id=eq.${integration.id}`,
    "PATCH",
    {
      channel_id: channelId,
      channel_resource_id: response.data?.resourceId || null,
      channel_expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    }
  );

  console.log("[gcal] Push channel registered:", channelId, "resourceId:", response.data?.resourceId);
}

// ─── OAuth Routes ───────────────────────────────────────────

router.get("/auth", requireAuth, (req, res) => {
  const { clinic_id, user_id } = req.query;
  if (!clinic_id || !user_id) {
    return res.status(400).json({ error: "clinic_id and user_id required" });
  }
  // Validar que o clinic_id/user_id da query sao do usuario autenticado —
  // senao um atacante conecta Google Calendar de outra clinica na propria conta.
  if (clinic_id !== req.auth.clinicId || user_id !== req.auth.userId) {
    return res.status(403).json({ error: "Clinic mismatch" });
  }

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    return res.status(500).json({ error: "Google OAuth not configured on server" });
  }

  const client = makeOAuth2Client();
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state: JSON.stringify({ clinic_id, user_id }),
  });

  res.json({ url });
});

router.get("/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code || !state) {
      return res.status(400).send("Missing code or state");
    }

    const { clinic_id, user_id } = JSON.parse(state);
    const client = makeOAuth2Client();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: client });
    const { data: userInfo } = await oauth2.userinfo.get();

    const existing = await getIntegration(clinic_id);

    const integrationData = {
      clinic_id,
      connected_by: user_id,
      google_email: userInfo.email,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token || existing?.refresh_token || "",
      token_expiry: new Date(tokens.expiry_date).toISOString(),
      calendar_id: "primary",
      sync_enabled: true,
      // Clear stale data from previous account to force full resync
      sync_token: null,
      channel_id: null,
      channel_expiry: null,
      last_sync_at: null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      await sbFetch(
        `google_calendar_integrations?id=eq.${existing.id}`,
        "PATCH",
        integrationData
      );

      // Detach old Google events from appointments (they belong to previous account)
      try {
        await sbFetch(
          `appointments?clinic_id=eq.${clinic_id}&sync_source=eq.google&google_event_id=not.is.null`,
          "PATCH",
          { google_event_id: null, google_calendar_id: null, sync_source: "local" }
        );
        console.log("[gcal] Cleared old Google event references for clinic:", clinic_id);
      } catch (cleanErr) {
        console.error("[gcal] Failed to clean old appointments:", cleanErr.message);
      }
    } else {
      await sbFetch("google_calendar_integrations", "POST", integrationData);
    }

    // Register push notification channel
    try {
      await registerPushChannel(clinic_id);
    } catch (err) {
      console.error("[gcal] Failed to register push channel:", err.message);
    }

    // Initial sync — pull existing Google events into the system
    try {
      const result = await doIncrementalSync(clinic_id);
      console.log("[gcal] Initial sync after connect:", result);
    } catch (err) {
      console.error("[gcal] Initial sync failed:", err.message);
    }

    const appBase = GOOGLE_REDIRECT_URI.replace(/\/api\/gcal\/callback$/, "");
    res.redirect(`${appBase}/agenda?gcal=connected`);
  } catch (err) {
    console.error("[gcal] OAuth callback error:", err);
    res.status(500).send("Erro ao conectar Google Calendar. Tente novamente.");
  }
});

router.post("/disconnect", requireAuth, async (req, res) => {
  try {
    const { clinic_id } = req.body;
    if (!clinic_id) return res.status(400).json({ error: "clinic_id required" });
    if (clinic_id !== req.auth.clinicId) {
      return res.status(403).json({ error: "Clinic mismatch" });
    }

    const integration = await getIntegration(clinic_id);
    if (!integration) return res.json({ ok: true });

    if (integration.channel_id) {
      try {
        const calendar = getCalendarClient(integration);
        await calendar.channels.stop({
          requestBody: { id: integration.channel_id, resourceId: integration.channel_resource_id || integration.channel_id },
        });
      } catch {}
    }

    await sbFetch(
      `google_calendar_integrations?clinic_id=eq.${clinic_id}`,
      "DELETE"
    );

    res.json({ ok: true });
  } catch (err) {
    console.error("[gcal] Disconnect error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/status", requireAuth, async (req, res) => {
  try {
    const { clinic_id } = req.body;
    if (!clinic_id) return res.status(400).json({ error: "clinic_id required" });
    if (clinic_id !== req.auth.clinicId) {
      return res.status(403).json({ error: "Clinic mismatch" });
    }

    const integration = await getIntegration(clinic_id);
    if (!integration) {
      return res.json({ connected: false });
    }

    res.json({
      connected: true,
      google_email: integration.google_email,
      sync_enabled: integration.sync_enabled,
      last_sync_at: integration.last_sync_at,
      calendar_id: integration.calendar_id,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Sync Routes ────────────────────────────────────────────

router.post("/sync", requireAuth, async (req, res) => {
  try {
    const { clinic_id } = req.body;
    if (!clinic_id) return res.status(400).json({ error: "clinic_id required" });
    if (clinic_id !== req.auth.clinicId) {
      return res.status(403).json({ error: "Clinic mismatch" });
    }

    // Clear sync_token to force full sync (re-import all events)
    const integration = await getIntegration(clinic_id);
    if (!integration) return res.status(404).json({ error: "Not connected" });

    await sbFetch(`google_calendar_integrations?id=eq.${integration.id}`, "PATCH", {
      sync_token: null,
    });

    const result = await doIncrementalSync(clinic_id);
    if (!result) return res.status(404).json({ error: "Sync failed" });

    res.json({ ok: true, ...result });
  } catch (err) {
    console.error("[gcal] Sync error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/push", async (req, res) => {
  const channelId = req.headers["x-goog-channel-id"];
  const resourceState = req.headers["x-goog-resource-state"];

  console.log("[gcal] Push notification:", { channelId, resourceState });

  res.status(200).end();

  if (resourceState === "sync") return;

  try {
    const rows = await sbFetch(
      `google_calendar_integrations?channel_id=eq.${channelId}&limit=1`
    );
    const integration = rows?.[0];
    if (!integration) {
      console.warn("[gcal] Push for unknown channel:", channelId);
      return;
    }

    const result = await doIncrementalSync(integration.clinic_id);
    console.log("[gcal] Push sync done:", result);
  } catch (err) {
    console.error("[gcal] Push handler error:", err);
  }
});

router.post("/push-to-google", requireAuth, async (req, res) => {
  try {
    const { clinic_id, appointment_id } = req.body;
    if (!clinic_id || !appointment_id) {
      return res.status(400).json({ error: "clinic_id and appointment_id required" });
    }
    if (clinic_id !== req.auth.clinicId) {
      return res.status(403).json({ error: "Clinic mismatch" });
    }

    let integration = await getIntegration(clinic_id);
    if (!integration || !integration.sync_enabled) {
      return res.json({ ok: true, synced: false, reason: "not_connected" });
    }

    integration = await refreshTokenIfNeeded(integration);

    const appts = await sbFetch(
      `appointments?id=eq.${appointment_id}&select=*,patient:patients!appointments_patient_id_fkey(full_name,phone)&limit=1`
    );
    const appt = appts?.[0];
    if (!appt) return res.status(404).json({ error: "Appointment not found" });

    if (appt.sync_source === "google") {
      return res.json({ ok: true, synced: false, reason: "from_google" });
    }

    const calendar = getCalendarClient(integration);
    const calendarId = integration.calendar_id || "primary";

    const startDate = new Date(appt.date);
    const endDate = new Date(startDate.getTime() + (appt.duration_minutes || 30) * 60000);

    // Fallback NAO usa a marca Ventture — se re-importar pelo Google, vira
    // titulo sujo pro cliente. Prefere tipo+horario (Ex: "Procedimento 14:00").
    const startHHmm = new Date(appt.date).toISOString().slice(11, 16);
    const eventBody = {
      summary: appt.title
        || (appt.patient?.full_name
          ? `${appt.patient.full_name}${appt.reason ? ` - ${appt.reason}` : ""}`
          : appt.reason || `${appt.appointment_type || "Compromisso"} ${startHHmm}`),
      description: [
        appt.internal_notes,
        appt.patient?.phone ? `Tel: ${appt.patient.phone}` : null,
        `Status: ${appt.status}`,
      ].filter(Boolean).join("\n"),
      start: { dateTime: startDate.toISOString(), timeZone: integration.timezone || "America/Sao_Paulo" },
      end: { dateTime: endDate.toISOString(), timeZone: integration.timezone || "America/Sao_Paulo" },
      extendedProperties: {
        private: { ventture_id: appt.id },
      },
    };

    let googleEventId = appt.google_event_id;

    if (googleEventId) {
      if (appt.status === "cancelada") {
        await calendar.events.delete({ calendarId, eventId: googleEventId });
      } else {
        await calendar.events.update({
          calendarId,
          eventId: googleEventId,
          requestBody: eventBody,
        });
      }
    } else if (appt.status !== "cancelada") {
      const created = await calendar.events.insert({
        calendarId,
        requestBody: eventBody,
      });
      googleEventId = created.data.id;
      if (!googleEventId) {
        console.error("[gcal] Google retornou evento sem id:", created.data);
        throw new Error("Google Calendar retornou evento sem id");
      }

      await sbFetch(`appointments?id=eq.${appointment_id}`, "PATCH", {
        google_event_id: googleEventId,
        google_calendar_id: calendarId,
      });
    }

    res.json({ ok: true, synced: true, google_event_id: googleEventId });
  } catch (err) {
    console.error("[gcal] Push to Google error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/renew-channels", async (req, res) => {
  try {
    const renewed = await renewExpiringChannels();
    res.json({ ok: true, renewed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Exported background functions ──────────────────────────

/**
 * Poll all connected clinics — incremental sync + channel renewal.
 * Called by setInterval in server/index.js every 2 minutes (primary process only).
 * Processes clinics in parallel batches of CONCURRENCY.
 */
export async function pollAllIntegrations() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;

  try {
    const rows = await sbFetch("google_calendar_integrations?sync_enabled=eq.true");
    if (!rows?.length) return;

    console.log(`[gcal] Polling ${rows.length} integration(s)...`);

    const CONCURRENCY = 5;
    for (let i = 0; i < rows.length; i += CONCURRENCY) {
      const batch = rows.slice(i, i + CONCURRENCY);
      await Promise.allSettled(
        batch.map(async (integration) => {
          try {
            const result = await doIncrementalSync(integration.clinic_id);
            if (result && (result.created || result.updated || result.cancelled)) {
              console.log(`[gcal] Poll sync ${integration.clinic_id}:`, result);
            }
          } catch (err) {
            console.error(`[gcal] Poll sync failed for ${integration.clinic_id}:`, err.message);
          }
        })
      );
    }

    // Also renew expiring channels
    await renewExpiringChannels();
  } catch (err) {
    console.error("[gcal] pollAllIntegrations error:", err.message);
  }
}

/**
 * Renew push channels that expire within the next 24 hours.
 */
export async function renewExpiringChannels() {
  const soon = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const rows = await sbFetch(
    `google_calendar_integrations?sync_enabled=eq.true&channel_expiry=lt.${soon}`
  );

  let renewed = 0;
  for (const row of rows || []) {
    try {
      await registerPushChannel(row.clinic_id);
      renewed++;
      console.log(`[gcal] Channel renewed for clinic ${row.clinic_id}`);
    } catch (err) {
      console.error(`[gcal] Failed to renew channel for clinic ${row.clinic_id}:`, err.message);
    }
  }
  return renewed;
}

export default router;
