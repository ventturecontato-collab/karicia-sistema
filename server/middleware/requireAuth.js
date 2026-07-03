// Middleware que valida o JWT do Supabase e anexa { userId, clinicId, profileId }
// em req.auth. Rotas que manipulam dados de uma clinica devem usar esse middleware
// e sempre validar que req.auth.clinicId === body.clinic_id (ou equivalent) para
// evitar IDOR.

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "";

// Cache em-memory simples: userId -> { clinicId, profileId, expiresAt }
// Evita 1 query no Supabase a cada request. TTL curto (60s) para propagar
// trocas de clinica ativa / logout / alteracoes de role rapido.
const profileCache = new Map();
const CACHE_TTL_MS = 60_000;

async function fetchProfile(userId) {
  const url = `${SUPABASE_URL}/rest/v1/profiles?user_id=eq.${userId}&limit=1&select=id,clinic_id,active_clinic_id`;
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!res.ok) throw new Error(`profiles lookup failed: ${res.status}`);
  const rows = await res.json();
  return rows?.[0] || null;
}

async function getProfileCached(userId) {
  const cached = profileCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const profile = await fetchProfile(userId);
  profileCache.set(userId, {
    value: profile,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  return profile;
}

export function requireAuth(req, res, next) {
  const authHeader = req.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
  })
    .then(async (userRes) => {
      if (!userRes.ok) {
        return res.status(401).json({ error: "Invalid session" });
      }
      const user = await userRes.json();
      const profile = await getProfileCached(user.id);
      if (!profile?.clinic_id) {
        return res.status(403).json({ error: "No clinic associated" });
      }

      req.auth = {
        userId: user.id,
        clinicId: profile.active_clinic_id || profile.clinic_id,
        profileId: profile.id,
      };
      next();
    })
    .catch((err) => {
      console.error("[requireAuth] Error:", err.message);
      res.status(401).json({ error: "Authentication failed" });
    });
}

// Valida que um clinic_id passado pelo cliente (ex: body.clinic_id) eh o mesmo
// do usuario autenticado. Usar depois do requireAuth.
export function assertOwnClinic(req, res, clinicIdFromRequest) {
  const clinicId = clinicIdFromRequest || req.body?.clinic_id || req.body?.clinicId;
  if (!clinicId) {
    res.status(400).json({ error: "clinic_id required" });
    return null;
  }
  if (clinicId !== req.auth?.clinicId) {
    res.status(403).json({ error: "Clinic mismatch" });
    return null;
  }
  return clinicId;
}
