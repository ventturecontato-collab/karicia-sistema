import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { action, clinicId, ...params } = await req.json();

    // Get WhatsApp instance for this clinic
    const { data: instance, error: instanceError } = await supabase
      .from("whatsapp_instances")
      .select("*")
      .eq("clinic_id", clinicId)
      .single();

    if (instanceError || !instance) {
      return new Response(
        JSON.stringify({ error: "Instância WhatsApp não configurada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const baseUrl = instance.api_url.replace(/\/$/, "");
    // uazapi v2: auth via header "token" with instance token
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      token: instance.session_key,
    };

    let response: Response;

    switch (action) {
      case "connect": {
        response = await fetch(`${baseUrl}/instance/connect`, {
          method: "POST",
          headers,
        });

        const connectData = await response.json();
        const isConnected = connectData?.instance?.status === "connected" || connectData?.connected === true;
        const qrCode = connectData?.instance?.qrcode || null;
        const owner = connectData?.instance?.owner || null;

        if (isConnected) {
          const updates: Record<string, unknown> = { status: "connected", qr_code: null, updated_at: new Date().toISOString() };
          if (owner) updates.phone_number = owner;
          await supabase.from("whatsapp_instances").update(updates).eq("id", instance.id);
        } else if (qrCode) {
          await supabase
            .from("whatsapp_instances")
            .update({ qr_code: qrCode, status: "qr_pending", updated_at: new Date().toISOString() })
            .eq("id", instance.id);
        }

        return new Response(
          JSON.stringify(connectData),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case "status": {
        response = await fetch(`${baseUrl}/instance/status`, {
          method: "GET",
          headers,
        });

        const statusData = await response.json();
        const isConnected = statusData?.instance?.status === "connected" || statusData?.status?.connected === true;
        const owner = statusData?.instance?.owner || null;

        const updates: Record<string, unknown> = {
          status: isConnected ? "connected" : "disconnected",
          updated_at: new Date().toISOString(),
        };
        if (owner) updates.phone_number = owner;
        await supabase.from("whatsapp_instances").update(updates).eq("id", instance.id);

        return new Response(
          JSON.stringify({ ...statusData, is_connected: isConnected }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case "disconnect": {
        response = await fetch(`${baseUrl}/instance/disconnect`, {
          method: "POST",
          headers,
        });

        await supabase
          .from("whatsapp_instances")
          .update({ status: "disconnected", qr_code: null, phone_number: null, updated_at: new Date().toISOString() })
          .eq("id", instance.id);

        break;
      }

      case "sendText": {
        response = await fetch(`${baseUrl}/send/text`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            number: params.number,
            text: params.text,
          }),
        });
        break;
      }

      case "sendImage": {
        response = await fetch(`${baseUrl}/send/image`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            number: params.number,
            imageUrl: params.url,
            caption: params.caption || "",
          }),
        });
        break;
      }

      case "setWebhook": {
        response = await fetch(`${baseUrl}/webhook`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            url: params.webhookUrl,
            enabled: true,
            events: ["messages", "messages_update"],
          }),
        });
        break;
      }

      case "getProfilePicture": {
        response = await fetch(`${baseUrl}/chat/details`, {
          method: "POST",
          headers,
          body: JSON.stringify({ number: params.number, preview: true }),
        });
        break;
      }

      default:
        return new Response(
          JSON.stringify({ error: `Ação desconhecida: ${action}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }

    const data = await response.json();
    return new Response(
      JSON.stringify(data),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Proxy error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
