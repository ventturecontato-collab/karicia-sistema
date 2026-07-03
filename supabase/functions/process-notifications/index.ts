import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function renderTemplate(
  template: string,
  vars: Record<string, string>
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, value || "");
  }
  return result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch notifications that are scheduled and due
    const { data: notifications, error: fetchError } = await supabase
      .from("appointment_notifications")
      .select("*")
      .eq("status", "scheduled")
      .lte("scheduled_for", new Date().toISOString())
      .limit(50);

    if (fetchError) {
      console.error("Error fetching notifications:", fetchError);
      return new Response(
        JSON.stringify({ error: fetchError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!notifications || notifications.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, message: "No pending notifications" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let processed = 0;
    let failed = 0;

    for (const notification of notifications) {
      try {
        // Fetch appointment with patient and professional data
        const { data: appointment } = await supabase
          .from("appointments")
          .select("*, patient:patients!appointments_patient_id_fkey(full_name, phone)")
          .eq("id", notification.appointment_id)
          .single();

        if (!appointment) {
          await supabase
            .from("appointment_notifications")
            .update({
              status: "failed",
              error_message: "Appointment not found",
              sent_at: new Date().toISOString(),
            })
            .eq("id", notification.id);
          failed++;
          continue;
        }

        // Fetch professional
        let professionalName = "Profissional";
        if (appointment.professional_id) {
          const { data: prof } = await supabase
            .from("professionals")
            .select("name")
            .eq("id", appointment.professional_id)
            .single();
          if (prof) professionalName = prof.name;
        }

        // Fetch clinic
        const { data: clinic } = await supabase
          .from("clinics")
          .select("name, address")
          .eq("id", notification.clinic_id)
          .single();

        // Fetch template
        const { data: template } = await supabase
          .from("notification_templates")
          .select("template_text, is_enabled")
          .eq("clinic_id", notification.clinic_id)
          .eq("type", notification.type)
          .single();

        if (!template || !template.is_enabled) {
          await supabase
            .from("appointment_notifications")
            .update({
              status: "cancelled",
              error_message: "Template disabled or not found",
              sent_at: new Date().toISOString(),
            })
            .eq("id", notification.id);
          continue;
        }

        const apptDate = new Date(appointment.date);
        const vars: Record<string, string> = {
          nome: appointment.patient?.full_name || "Paciente",
          profissional: professionalName,
          data: apptDate.toLocaleDateString("pt-BR"),
          hora: apptDate.toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          nome_clinica: clinic?.name || "Clínica",
          endereco_clinica: clinic?.address || "",
        };

        const messageContent = renderTemplate(template.template_text, vars);

        // ============================================================
        // WHATSAPP INTEGRATION POINT
        // When ready to integrate with a WhatsApp API (Evolution API,
        // Twilio, etc.), add the HTTP call here:
        //
        // const whatsappApiUrl = Deno.env.get("WHATSAPP_API_URL");
        // const whatsappApiKey = Deno.env.get("WHATSAPP_API_KEY");
        // if (whatsappApiUrl && notification.recipient_phone) {
        //   const response = await fetch(whatsappApiUrl, {
        //     method: "POST",
        //     headers: {
        //       "Content-Type": "application/json",
        //       "Authorization": `Bearer ${whatsappApiKey}`,
        //     },
        //     body: JSON.stringify({
        //       phone: notification.recipient_phone,
        //       message: messageContent,
        //     }),
        //   });
        //   if (!response.ok) throw new Error(`WhatsApp API error: ${response.status}`);
        // }
        // ============================================================

        // Mark as sent (simulated mode)
        await supabase
          .from("appointment_notifications")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
            message_content: messageContent,
            recipient_phone: appointment.patient?.phone || null,
          })
          .eq("id", notification.id);

        processed++;
        console.log(`Notification ${notification.id} sent: ${messageContent}`);
      } catch (err) {
        console.error(`Error processing notification ${notification.id}:`, err);
        await supabase
          .from("appointment_notifications")
          .update({
            status: "failed",
            error_message: err.message || "Unknown error",
            sent_at: new Date().toISOString(),
          })
          .eq("id", notification.id);
        failed++;
      }
    }

    return new Response(
      JSON.stringify({ processed, failed, total: notifications.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
