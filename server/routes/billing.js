import { Router } from "express";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

// ─── Startup diagnostics ─────────────────────────────────────────────
console.log("[billing] Module loaded");
console.log(`[billing] SUPABASE_URL: ${SUPABASE_URL ? SUPABASE_URL.substring(0, 40) + "..." : "NOT SET"}`);
console.log(`[billing] SUPABASE_KEY: ${SUPABASE_KEY ? (process.env.SUPABASE_SERVICE_ROLE_KEY ? "SERVICE_ROLE" : "ANON/OTHER") : "NOT SET"}`);

// ─── Helpers ─────────────────────────────────────────────────────────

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

// Verify Supabase JWT and extract user info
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

    return {
      userId: user.id,
      clinicId: profile.active_clinic_id || profile.clinic_id,
      email: profile.email || user.email,
      fullName: profile.full_name,
    };
  } catch (err) {
    console.error("[billing] Auth error:", err.message);
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

// ─── Public: List plans ──────────────────────────────────────────────

router.get("/plans", async (_req, res) => {
  try {
    const plans = await sbFetch(
      "subscription_plans?is_active=eq.true&order=price_monthly.asc",
      "GET"
    );
    res.json({ data: plans || [] });
  } catch (err) {
    console.error("[billing] Plans error:", err.message);
    res.status(500).json({ error: "Failed to fetch plans" });
  }
});

// ─── Authenticated: Get current subscription ─────────────────────────

router.get("/subscription", async (req, res) => {
  const auth = await verifyAuth(req, res);
  if (!auth) return;

  try {
    const subs = await sbFetch(
      `subscriptions?clinic_id=eq.${auth.clinicId}&limit=1&select=*,plan:subscription_plans(*)`,
      "GET"
    );
    const sub = subs?.[0] || null;
    res.json({ data: sub });
  } catch (err) {
    console.error("[billing] Subscription error:", err.message);
    res.status(500).json({ error: "Failed to fetch subscription" });
  }
});

// ─── Platform admin: create clinic with trial ────────────────────────

// Verify Supabase JWT and confirm caller is platform_admin
async function verifyPlatformAdmin(req, res) {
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

    const roles = await sbFetch(
      `user_roles?user_id=eq.${user.id}&role=eq.platform_admin&limit=1`,
      "GET",
    );
    if (!roles || roles.length === 0) {
      res.status(403).json({ error: "Platform admin role required" });
      return null;
    }

    return { userId: user.id, email: user.email };
  } catch (err) {
    console.error("[billing] verifyPlatformAdmin error:", err.message);
    res.status(401).json({ error: "Authentication failed" });
    return null;
  }
}

// POST /admin-create-clinic
// Cria uma clínica nova já ativa ou em período de trial. Não há cobrança
// automática — o acesso é controlado manualmente pelo platform_admin.
router.post("/admin-create-clinic", async (req, res) => {
  const auth = await verifyPlatformAdmin(req, res);
  if (!auth) return;

  try {
    const {
      email,
      password,
      fullName,
      clinicName,
      cnpj,
      phone,
      planSlug,
      trialMonths,
    } = req.body;

    if (!email || !password || !fullName || !clinicName || !planSlug) {
      return res
        .status(422)
        .json({ error: "Campos obrigatórios não preenchidos" });
    }
    if (password.length < 6) {
      return res
        .status(422)
        .json({ error: "Senha deve ter no mínimo 6 caracteres" });
    }
    const months = Number(trialMonths);
    if (!Number.isFinite(months) || months < 0 || months > 24) {
      return res
        .status(422)
        .json({ error: "Período de trial inválido (0–24 meses)" });
    }

    // Verifica plano
    const plans = await sbFetch(
      `subscription_plans?slug=eq.${encodeURIComponent(planSlug)}&is_active=eq.true&limit=1`,
      "GET",
    );
    const plan = plans?.[0];
    if (!plan) return res.status(404).json({ error: "Plano não encontrado" });

    // Cria usuário (trigger handle_new_user fires e cria profile + clinic + subscription)
    const createUserRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          clinic_name: clinicName,
          phone: phone || null,
          cnpj: cnpj || null,
        },
      }),
    });

    if (!createUserRes.ok) {
      const errBody = await createUserRes.json().catch(() => ({}));
      if (createUserRes.status === 422) {
        return res
          .status(409)
          .json({ error: "Este email já está cadastrado." });
      }
      throw new Error(
        `Falha ao criar usuário: ${createUserRes.status} - ${JSON.stringify(errBody)}`,
      );
    }

    const newUser = await createUserRes.json();
    const userId = newUser.id;

    // Espera profile do trigger (sincrono, mas com pequeno delay para retry)
    let profile = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const profiles = await sbFetch(
        `profiles?user_id=eq.${userId}&limit=1`,
        "GET",
      );
      profile = profiles?.[0];
      if (profile?.clinic_id) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!profile?.clinic_id) {
      throw new Error(`Perfil não encontrado para o usuário ${userId}`);
    }
    const clinicId = profile.clinic_id;

    // Pega subscription criada pelo trigger
    const subs = await sbFetch(
      `subscriptions?clinic_id=eq.${clinicId}&limit=1`,
      "GET",
    );
    const subscription = subs?.[0];
    if (!subscription) {
      throw new Error(
        `Subscription não encontrada para a clínica ${clinicId}`,
      );
    }

    // Define acesso: months>0 → trial (status='trialing' + trial_ends_at);
    // months=0 → clínica entra ativa imediatamente (sem cobrança automática,
    // acesso controlado manualmente pelo admin via Suspender/Reativar).
    let trialEndsAt = null;
    let status = "trialing";
    if (months > 0) {
      const end = new Date();
      end.setMonth(end.getMonth() + months);
      trialEndsAt = end.toISOString();
    } else {
      status = "active";
    }

    await sbFetch(`subscriptions?id=eq.${subscription.id}`, "PATCH", {
      status,
      trial_ends_at: trialEndsAt,
      plan_id: plan.id,
      updated_at: new Date().toISOString(),
    });

    res.json({
      data: {
        user_id: userId,
        clinic_id: clinicId,
        subscription_id: subscription.id,
        status,
        trial_ends_at: trialEndsAt,
      },
    });
  } catch (err) {
    console.error(
      "[billing] admin-create-clinic error:",
      err.message,
      err.stack,
    );
    res
      .status(500)
      .json({ error: err.message || "Erro ao criar clínica." });
  }
});

export default router;
