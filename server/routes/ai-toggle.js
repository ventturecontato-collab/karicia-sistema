import { Router } from "express";
import { isUrlSafe } from "../lib/urlSafety.js";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

async function sbFetch(path, method = "GET", body) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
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

async function verifyAuth(req, res) {
  const authHeader = req.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }

  try {
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: "Invalid session" });
      return null;
    }
    const user = await userRes.json();

    const profiles = await sbFetch(`profiles?user_id=eq.${user.id}&limit=1`, "GET");
    const profile = profiles?.[0];
    if (!profile?.clinic_id) {
      res.status(403).json({ error: "No clinic associated" });
      return null;
    }

    return { userId: user.id, clinicId: profile.active_clinic_id || profile.clinic_id };
  } catch (err) {
    console.error("[ai-toggle] Auth error:", err.message);
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

// POST /api/leads/:id/toggle-ai
router.post("/leads/:id/toggle-ai", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const { enabled } = req.body;
    if (typeof enabled !== "boolean") {
      return res.status(422).json({ error: "enabled (boolean) is required" });
    }

    // Verify lead belongs to clinic
    const leads = await sbFetch(
      `leads?id=eq.${req.params.id}&clinic_id=eq.${auth.clinicId}&limit=1`,
      "GET"
    );
    const lead = leads?.[0];
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    // Update ai_enabled
    const updated = await sbFetch(`leads?id=eq.${req.params.id}`, "PATCH", {
      ai_enabled: enabled,
      updated_at: new Date().toISOString(),
    });
    const updatedLead = updated?.[0] || { ...lead, ai_enabled: enabled };

    // Fetch clinic's ai_webhook_url
    const clinics = await sbFetch(
      `clinics?id=eq.${auth.clinicId}&select=ai_webhook_url&limit=1`,
      "GET"
    );
    const webhookUrl = clinics?.[0]?.ai_webhook_url;

    // Fire webhook if configured (fire-and-forget)
    // Anti-SSRF: so dispara o webhook se a URL apontar para host publico https.
    // URL vem do banco (configuravel pela clinica) — sem isso, um valor
    // malicioso poderia atingir 169.254.169.254 (metadata cloud) ou servicos
    // internos.
    if (webhookUrl && isUrlSafe(webhookUrl)) {
      const payload = {
        event: "ai.toggle",
        lead: {
          id: updatedLead.id,
          name: updatedLead.name,
          phone: updatedLead.phone,
          email: updatedLead.email,
          stage: updatedLead.stage,
          status: updatedLead.status,
          ai_enabled: enabled,
          source: updatedLead.source,
          notes: updatedLead.notes,
          priority: updatedLead.priority,
          chat_link: updatedLead.chat_link,
        },
        operation: enabled ? "activate" : "deactivate",
        clinic_id: auth.clinicId,
        timestamp: new Date().toISOString(),
      };

      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      }).catch((err) => console.error("[ai-toggle] Webhook failed:", err.message));
    } else if (webhookUrl) {
      console.warn("[ai-toggle] Webhook URL bloqueada por SSRF guard:", webhookUrl);
    }

    res.json({ data: updatedLead });
  } catch (err) {
    console.error("[ai-toggle] Error:", err.message);
    res.status(500).json({ error: "Failed to toggle AI" });
  }
});

export default router;
