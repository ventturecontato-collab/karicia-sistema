import { Router } from "express";
import crypto from "crypto";
import { requireScope } from "../middleware/scopes.js";
import { validate } from "../middleware/validate.js";
import { isUrlSafe } from "../../../lib/urlSafety.js";

const VALID_EVENTS = [
  "lead.created", "lead.updated", "lead.deleted",
  "consultation.created", "consultation.updated",
  "financial.created", "financial.updated", "financial.deleted",
];

export default function webhooksRouter(sbFetch) {
  const router = Router();

  // GET /api/v1/webhooks
  router.get("/", requireScope("webhooks:read"), async (req, res, next) => {
    try {
      const rows = await sbFetch(
        `api_webhooks?api_key_id=eq.${req.apiKey.id}&order=created_at.desc`, "GET"
      );
      res.json({ data: rows || [] });
    } catch (err) { next(err); }
  });

  // POST /api/v1/webhooks
  router.post("/", requireScope("webhooks:write"), validate({
    url: { required: true, type: "string" },
    events: { required: true, type: "array" },
  }), async (req, res, next) => {
    try {
      const { url, events } = req.body;

      if (!isUrlSafe(url)) {
        return res.status(422).json({
          error: { code: "VALIDATION_ERROR", message: "Webhook URL must be a valid HTTPS URL pointing to a public host" },
        });
      }

      const invalidEvents = events.filter((e) => !VALID_EVENTS.includes(e));
      if (invalidEvents.length > 0) {
        return res.status(422).json({
          error: {
            code: "VALIDATION_ERROR",
            message: `Invalid events: ${invalidEvents.join(", ")}. Valid events: ${VALID_EVENTS.join(", ")}`,
          },
        });
      }

      const secret = crypto.randomBytes(32).toString("hex");

      const created = await sbFetch("api_webhooks", "POST", {
        clinic_id: req.clinicId,
        api_key_id: req.apiKey.id,
        url,
        events,
        secret,
      });

      const wh = created?.[0];
      // Return secret only on creation
      res.status(201).json({ data: { ...wh, secret } });
    } catch (err) { next(err); }
  });

  // DELETE /api/v1/webhooks/:id
  router.delete("/:id", requireScope("webhooks:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `api_webhooks?id=eq.${req.params.id}&api_key_id=eq.${req.apiKey.id}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Webhook not found" } });

      // Anti-IDOR: o DELETE repete o filtro de ownership (api_key_id + clinic_id)
      // como defense-in-depth — nao confia apenas no SELECT anterior (evita
      // TOCTOU e garante isolamento de tenant mesmo se o SELECT mudar).
      await sbFetch(
        `api_webhooks?id=eq.${req.params.id}&api_key_id=eq.${req.apiKey.id}&clinic_id=eq.${req.clinicId}`,
        "DELETE"
      );

      res.status(204).end();
    } catch (err) { next(err); }
  });

  return router;
}
