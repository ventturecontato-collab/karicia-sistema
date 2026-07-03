import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MANAGER_ROLES = ["gestao", "gestor_unidade", "admin_corporativo", "diretor"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, serviceKey);

    const { action, email, password, fullName, clinicId, role } = await req.json();
    if (!action || !clinicId || !email) {
      return json({ error: "Parâmetros obrigatórios: action, clinicId, email" }, 400);
    }

    // --- Autentica o chamador ---
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return json({ error: "Não autenticado" }, 401);

    const userRes = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
    });
    if (!userRes.ok) return json({ error: "Token inválido" }, 401);
    const caller = await userRes.json();
    const callerId: string = caller.id;

    // --- Autoriza: precisa ser gestão da clínica (ou platform_admin) ---
    const [{ data: asg }, { data: glob }] = await Promise.all([
      admin.from("user_clinic_assignments").select("role").eq("user_id", callerId).eq("clinic_id", clinicId),
      admin.from("user_roles").select("role").eq("user_id", callerId),
    ]);
    const callerRoles = [...(asg ?? []), ...(glob ?? [])].map((r: { role: string }) => r.role);
    const allowed = callerRoles.some((r) => MANAGER_ROLES.includes(r)) || callerRoles.includes("platform_admin");
    if (!allowed) return json({ error: "Sem permissão para gerenciar usuários desta unidade" }, 403);

    const assignedRole = role || "usuario";

    // --- Cria ou convida o usuário no Auth ---
    let newUserId: string;

    if (action === "create") {
      if (!password || String(password).length < 8) {
        return json({ error: "Senha deve ter ao menos 8 caracteres" }, 400);
      }
      const res = await fetch(`${url}/auth/v1/admin/users`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName || email },
        }),
      });
      if (res.status === 422) return json({ error: "Já existe um usuário com este e-mail" }, 409);
      if (!res.ok) return json({ error: `Falha ao criar usuário (${res.status})` }, 500);
      newUserId = (await res.json()).id;
    } else if (action === "invite") {
      const res = await fetch(`${url}/auth/v1/invite`, {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email, data: { full_name: fullName || email } }),
      });
      if (res.status === 422) return json({ error: "Já existe um usuário com este e-mail" }, 409);
      if (!res.ok) return json({ error: `Falha ao convidar usuário (${res.status}). Verifique o SMTP do projeto.` }, 500);
      newUserId = (await res.json()).id;
    } else {
      return json({ error: "Ação inválida" }, 400);
    }

    // --- Garante profile vinculado à clínica (a trigger já criou o profile base) ---
    await admin
      .from("profiles")
      .update({ clinic_id: clinicId, active_clinic_id: clinicId, full_name: fullName || email })
      .eq("user_id", newUserId);

    // --- Vínculo na clínica com o papel escolhido (primário se for o 1º) ---
    const { data: existing } = await admin
      .from("user_clinic_assignments")
      .select("id")
      .eq("user_id", newUserId);
    const isPrimary = !existing || existing.length === 0;

    const { error: asgErr } = await admin
      .from("user_clinic_assignments")
      .upsert(
        { user_id: newUserId, clinic_id: clinicId, role: assignedRole, is_primary: isPrimary },
        { onConflict: "user_id,clinic_id,role" },
      );
    if (asgErr) return json({ error: `Usuário criado, mas falhou o vínculo: ${asgErr.message}` }, 500);

    return json({ ok: true, user_id: newUserId, action });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
