import crypto from "crypto";

export default function apiKeyAuth(sbFetch) {
  return async (req, res, next) => {
    const raw = extractKey(req);
    if (!raw) {
      return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "API key is required. Use Authorization: Bearer <key> or X-API-Key header." } });
    }

    try {
      const hash = crypto.createHash("sha256").update(raw).digest("hex");
      const rows = await sbFetch(`api_keys?key_hash=eq.${hash}&is_active=eq.true&limit=1`, "GET");
      const key = rows?.[0];

      if (!key) {
        return res.status(401).json({ error: { code: "INVALID_KEY", message: "Invalid or inactive API key" } });
      }

      if (key.expires_at && new Date(key.expires_at) < new Date()) {
        return res.status(401).json({ error: { code: "KEY_EXPIRED", message: "API key has expired" } });
      }

      req.apiKey = key;
      req.clinicId = key.clinic_id;

      // Update last_used_at (fire and forget)
      sbFetch(`api_keys?id=eq.${key.id}`, "PATCH", { last_used_at: new Date().toISOString() }).catch(() => {});

      next();
    } catch (err) {
      console.error("[api-v1] Auth error:", err.message);
      return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Authentication failed" } });
    }
  };
}

function extractKey(req) {
  const authHeader = req.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const xApiKey = req.get("x-api-key");
  if (xApiKey) return xApiKey.trim();
  return null;
}
