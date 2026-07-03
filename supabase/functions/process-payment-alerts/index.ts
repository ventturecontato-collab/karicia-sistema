import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split("T")[0];

    // Get all pending transactions with due_date
    const { data: transactions, error: txError } = await supabase
      .from("financial_transactions")
      .select("id, clinic_id, description, amount, due_date, type")
      .eq("status", "pendente")
      .not("due_date", "is", null);

    if (txError) throw txError;
    if (!transactions || transactions.length === 0) {
      return new Response(JSON.stringify({ message: "No pending transactions", processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get today's existing alerts to prevent duplicates
    const { data: existingAlerts } = await supabase
      .from("payment_alerts")
      .select("transaction_id, alert_type")
      .gte("created_at", `${todayStr}T00:00:00`)
      .lt("created_at", `${todayStr}T23:59:59`);

    const existingSet = new Set(
      (existingAlerts || []).map((a) => `${a.transaction_id}_${a.alert_type}`)
    );

    const alertsToInsert: any[] = [];

    for (const tx of transactions) {
      const dueDate = new Date(tx.due_date + "T00:00:00");
      const diffMs = dueDate.getTime() - today.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

      let alertType: string;
      let alertLevel: string;
      let message: string;
      const amount = `R$ ${Number(tx.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
      const dateStr = new Date(tx.due_date + "T12:00:00").toLocaleDateString("pt-BR");
      const desc = tx.description || "Conta sem descrição";

      if (diffDays < 0) {
        alertType = "overdue";
        alertLevel = "urgent";
        message = `URGENTE: ${desc} - ${amount} venceu em ${dateStr} (${Math.abs(diffDays)} dias de atraso)`;
      } else if (diffDays === 0) {
        alertType = "due_today";
        alertLevel = "red";
        message = `${desc} - ${amount} vence HOJE`;
      } else if (diffDays <= 3) {
        alertType = "due_soon";
        alertLevel = "yellow";
        message = `${desc} - ${amount} vence em ${dateStr} (${diffDays} dias)`;
      } else if (diffDays <= 7) {
        alertType = "due_soon";
        alertLevel = "blue";
        message = `${desc} - ${amount} vence em ${dateStr} (${diffDays} dias)`;
      } else {
        continue; // Skip transactions due in more than 7 days
      }

      const key = `${tx.id}_${alertType}`;
      if (existingSet.has(key)) continue;

      alertsToInsert.push({
        clinic_id: tx.clinic_id,
        transaction_id: tx.id,
        alert_type: alertType,
        alert_level: alertLevel,
        channel: "in_app",
        status: "pending",
        message_content: message,
        sent_at: new Date().toISOString(),
      });
    }

    if (alertsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from("payment_alerts")
        .insert(alertsToInsert);
      if (insertError) throw insertError;
    }

    return new Response(
      JSON.stringify({ message: "Alerts processed", processed: alertsToInsert.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Payment alerts error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
