import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate webhook requests via shared secret
    const webhookSecret = Deno.env.get("WEBHOOK_SECRET");
    if (webhookSecret) {
      const authUrl = new URL(req.url);
      const provided = authUrl.searchParams.get("secret") || req.headers.get("x-webhook-secret");
      if (provided !== webhookSecret) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const payload = await req.json();

    // Extract clinic identifier from URL params or payload
    const url = new URL(req.url);
    const clinicId = url.searchParams.get("clinic_id") || payload.clinic_id;

    if (!clinicId) {
      return new Response(
        JSON.stringify({ error: "clinic_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine event type from payload
    // uazapi sends different payload structures for different events
    const eventType = detectEventType(payload);

    switch (eventType) {
      case "message_received": {
        await handleIncomingMessage(supabase, clinicId, payload);
        break;
      }
      case "message_status": {
        await handleStatusUpdate(supabase, payload);
        break;
      }
      case "connection_update": {
        await handleConnectionUpdate(supabase, clinicId, payload);
        break;
      }
      case "qrcode": {
        await handleQrCode(supabase, clinicId, payload);
        break;
      }
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function detectEventType(payload: Record<string, unknown>): string {
  // uazapi webhook payloads contain different fields based on event
  if (payload.event === "qrcode" || payload.qrcode) return "qrcode";
  if (payload.event === "connection" || payload.status === "CONNECTED" || payload.status === "DISCONNECTED") return "connection_update";
  if (payload.event === "status" || payload.ack !== undefined) return "message_status";
  if (payload.message || payload.body || payload.text || payload.from) return "message_received";
  return "unknown";
}

function normalizePhone(raw: string): string {
  // Remove @c.us, @s.whatsapp.net, and non-digit chars
  return raw.replace(/@.*$/, "").replace(/\D/g, "");
}

async function handleIncomingMessage(
  supabase: ReturnType<typeof createClient>,
  clinicId: string,
  payload: Record<string, unknown>
) {
  const phone = normalizePhone(
    (payload.from as string) || (payload.sender as string) || ""
  );
  const content = (payload.body as string) || (payload.text as string) || (payload.message as string) || "";
  const whatsappMessageId = (payload.id as string) || (payload.messageId as string) || null;

  if (!phone || !content) return;

  // Find or create lead
  let lead = await findLeadByPhone(supabase, clinicId, phone);

  if (!lead) {
    // Auto-create lead from WhatsApp message
    const pushName = (payload.pushName as string) || (payload.senderName as string) || phone;
    const { data: newLead, error } = await supabase
      .from("leads")
      .insert({
        clinic_id: clinicId,
        name: pushName,
        phone,
        source: "whatsapp",
        stage: "Novo Lead",
        status: "novo",
        priority: "media",
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating lead:", error);
      return;
    }
    lead = newLead;

    // Timeline event
    await supabase.from("lead_timeline").insert({
      clinic_id: clinicId,
      lead_id: lead.id,
      event_type: "created",
      description: `Lead criado automaticamente via WhatsApp`,
    });

    // Fire-and-forget: buscar foto de perfil do WhatsApp.
    // Wrap em try/catch sincrono pra garantir que nenhum throw quebre o
    // handler principal do webhook (que precisa retornar ok pro provider).
    try {
      fetchProfilePicture(supabase, clinicId, lead.id as string, phone).catch((e) =>
        console.error("Profile pic fetch failed:", e),
      );
    } catch (e) {
      console.error("Profile pic wrapper failed:", e);
    }
  }

  // Insert message
  await supabase.from("lead_messages").insert({
    clinic_id: clinicId,
    lead_id: lead.id,
    direction: "inbound",
    content,
    message_type: "text",
    channel: "whatsapp",
    status: "delivered",
    whatsapp_message_id: whatsappMessageId,
  });

  // Update lead
  await supabase
    .from("leads")
    .update({
      last_interaction_at: new Date().toISOString(),
      unread_messages: (lead.unread_messages || 0) + 1,
    })
    .eq("id", lead.id);

  // Timeline event
  await supabase.from("lead_timeline").insert({
    clinic_id: clinicId,
    lead_id: lead.id,
    event_type: "message_received",
    description: content.substring(0, 100),
  });
}

async function handleStatusUpdate(
  supabase: ReturnType<typeof createClient>,
  payload: Record<string, unknown>
) {
  const whatsappMessageId = (payload.id as string) || (payload.messageId as string);
  if (!whatsappMessageId) return;

  // Map uazapi ack values to our status
  const ackMap: Record<number, string> = {
    1: "sent",
    2: "delivered",
    3: "read",
  };
  const ack = payload.ack as number;
  const newStatus = ackMap[ack];
  if (!newStatus) return;

  await supabase
    .from("lead_messages")
    .update({ status: newStatus })
    .eq("whatsapp_message_id", whatsappMessageId);
}

async function handleConnectionUpdate(
  supabase: ReturnType<typeof createClient>,
  clinicId: string,
  payload: Record<string, unknown>
) {
  const connected = payload.status === "CONNECTED" || payload.connected === true;
  const phoneNumber = (payload.phoneNumber as string) || (payload.phone as string) || null;

  await supabase
    .from("whatsapp_instances")
    .update({
      status: connected ? "connected" : "disconnected",
      phone_number: connected && phoneNumber ? normalizePhone(phoneNumber) : undefined,
      qr_code: connected ? null : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq("clinic_id", clinicId);
}

async function handleQrCode(
  supabase: ReturnType<typeof createClient>,
  clinicId: string,
  payload: Record<string, unknown>
) {
  const qrCode = (payload.qrcode as string) || (payload.qr_code as string) || (payload.data as string);
  if (!qrCode) return;

  await supabase
    .from("whatsapp_instances")
    .update({
      qr_code: qrCode,
      status: "qr_pending",
      updated_at: new Date().toISOString(),
    })
    .eq("clinic_id", clinicId);
}

async function fetchProfilePicture(
  supabase: ReturnType<typeof createClient>,
  clinicId: string,
  leadId: string,
  phone: string
) {
  const { data: instance } = await supabase
    .from("whatsapp_instances")
    .select("api_url, session_key")
    .eq("clinic_id", clinicId)
    .maybeSingle();
  if (!instance?.api_url || !instance?.session_key) return;

  const baseUrl = instance.api_url.replace(/\/$/, "");
  // Garante DDI 55 (Brasil) caso o numero venha sem codigo de pais
  let number = phone.replace(/\D/g, "");
  if (number.length === 10 || number.length === 11) number = "55" + number;

  let imageUrl: string | null = null;
  try {
    const res = await fetch(`${baseUrl}/chat/details`, {
      method: "POST",
      headers: { "Content-Type": "application/json", token: instance.session_key as string },
      body: JSON.stringify({ number, preview: true }),
    });
    if (res.ok) {
      const data = await res.json();
      imageUrl = data?.imagePreview || data?.image || null;
    }
  } catch (e) {
    console.error("uazapi /chat/details error:", e);
  }

  await supabase
    .from("leads")
    .update({
      profile_picture_url: imageUrl,
      profile_picture_fetched_at: new Date().toISOString(),
    })
    .eq("id", leadId);
}

async function findLeadByPhone(
  supabase: ReturnType<typeof createClient>,
  clinicId: string,
  phone: string
): Promise<Record<string, unknown> | null> {
  // Try exact match first
  const { data } = await supabase
    .from("leads")
    .select("*")
    .eq("clinic_id", clinicId)
    .eq("phone", phone)
    .limit(1)
    .maybeSingle();

  if (data) return data;

  // Try matching last 8-9 digits (handles country code variations)
  const shortPhone = phone.slice(-9);
  const { data: fuzzy } = await supabase
    .from("leads")
    .select("*")
    .eq("clinic_id", clinicId)
    .ilike("phone", `%${shortPhone}`)
    .limit(1)
    .maybeSingle();

  return fuzzy;
}
