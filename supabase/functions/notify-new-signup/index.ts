const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const NOTIFY_EMAIL = "ventture.contato@gmail.com";

interface SignupPayload {
  fullName: string;
  clinicName: string;
  email: string;
  phone?: string;
  cnpj?: string;
}

function buildEmailHtml(data: SignupPayload): string {
  const now = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 24px; border-radius: 12px 12px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 22px;">Nova Conta Criada</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 4px 0 0;">VenttureHealth PRO</p>
      </div>
      <div style="background: #f9fafb; padding: 24px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Nome</td>
            <td style="padding: 8px 0; font-weight: 600; font-size: 14px;">${data.fullName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Clínica</td>
            <td style="padding: 8px 0; font-weight: 600; font-size: 14px;">${data.clinicName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Email</td>
            <td style="padding: 8px 0; font-size: 14px;">${data.email}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Telefone</td>
            <td style="padding: 8px 0; font-size: 14px;">${data.phone || "Não informado"}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">CNPJ</td>
            <td style="padding: 8px 0; font-size: 14px;">${data.cnpj || "Não informado"}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Data/Hora</td>
            <td style="padding: 8px 0; font-size: 14px;">${now}</td>
          </tr>
        </table>
      </div>
    </div>
  `;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!RESEND_API_KEY) {
      console.error("[notify-new-signup] RESEND_API_KEY not set");
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data: SignupPayload = await req.json();

    if (!data.email || !data.clinicName) {
      return new Response(JSON.stringify({ error: "email and clinicName required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "VenttureHealth <onboarding@resend.dev>",
        to: [NOTIFY_EMAIL],
        subject: `Nova conta criada: ${data.clinicName}`,
        html: buildEmailHtml(data),
      }),
    });

    const result = await res.json();

    if (!res.ok) {
      console.error("[notify-new-signup] Resend error:", result);
      return new Response(JSON.stringify({ error: "Failed to send email", details: result }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("[notify-new-signup] Email sent:", result.id, "→", NOTIFY_EMAIL);

    return new Response(JSON.stringify({ ok: true, id: result.id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[notify-new-signup] Error:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
