import crypto from "crypto";

export async function dispatchWebhooks(sbFetch, clinicId, event, payload) {
  try {
    const webhooks = await sbFetch(
      `api_webhooks?clinic_id=eq.${clinicId}&is_active=eq.true&events=cs.{${event}}`,
      "GET"
    );
    if (!webhooks?.length) return;

    for (const wh of webhooks) {
      const body = JSON.stringify({
        event,
        data: payload,
        timestamp: new Date().toISOString(),
        webhook_id: wh.id,
      });

      const signature = crypto.createHmac("sha256", wh.secret).update(body).digest("hex");

      fetch(wh.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Ventture-Signature": signature,
          "X-Ventture-Event": event,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      })
        .then(async (res) => {
          await sbFetch(`api_webhooks?id=eq.${wh.id}`, "PATCH", {
            last_triggered_at: new Date().toISOString(),
            last_status_code: res.status,
            failure_count: res.ok ? 0 : wh.failure_count + 1,
          });
          if (!res.ok && wh.failure_count + 1 >= 10) {
            await sbFetch(`api_webhooks?id=eq.${wh.id}`, "PATCH", { is_active: false });
            console.warn(`[api-v1] Webhook ${wh.id} disabled after 10 failures`);
          }
        })
        .catch((err) => {
          console.error(`[api-v1] Webhook ${wh.id} delivery failed:`, err.message);
          sbFetch(`api_webhooks?id=eq.${wh.id}`, "PATCH", {
            last_triggered_at: new Date().toISOString(),
            failure_count: wh.failure_count + 1,
          }).catch(() => {});
        });
    }
  } catch (err) {
    console.error("[api-v1] dispatchWebhooks error:", err.message);
  }
}
