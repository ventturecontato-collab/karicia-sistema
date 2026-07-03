import { Router } from "express";
import { requireScope } from "../middleware/scopes.js";
import { validate } from "../middleware/validate.js";
import { dispatchWebhooks } from "../helpers/webhookDispatcher.js";

export default function leadsRouter(sbFetch, sbFetchWithCount) {
  const router = Router();

  // GET /api/v1/leads
  router.get("/", requireScope("leads:read"), async (req, res, next) => {
    try {
      const { page = 1, pageSize = 20, status, stage, source, priority, search } = req.query;
      const pg = Math.max(1, parseInt(page) || 1);
      const sz = Math.min(100, Math.max(1, parseInt(pageSize) || 20));
      const offset = (pg - 1) * sz;

      let path = `leads?clinic_id=eq.${req.clinicId}&order=last_interaction_at.desc`;
      path += `&offset=${offset}&limit=${sz}`;

      if (status) path += `&status=eq.${encodeURIComponent(status)}`;
      if (stage) path += `&stage=eq.${encodeURIComponent(stage)}`;
      if (source) path += `&source=eq.${encodeURIComponent(source)}`;
      if (priority) path += `&priority=eq.${encodeURIComponent(priority)}`;
      if (search) path += `&or=(name.ilike.*${encodeURIComponent(search)}*,phone.ilike.*${encodeURIComponent(search)}*,email.ilike.*${encodeURIComponent(search)}*)`;

      const { data, total } = await sbFetchWithCount(path);

      res.json({
        data,
        pagination: { page: pg, pageSize: sz, total, totalPages: Math.ceil(total / sz) },
      });
    } catch (err) { next(err); }
  });

  // GET /api/v1/leads/:id
  router.get("/:id", requireScope("leads:read"), async (req, res, next) => {
    try {
      const rows = await sbFetch(
        `leads?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!rows?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Lead not found" } });
      res.json({ data: rows[0] });
    } catch (err) { next(err); }
  });

  // POST /api/v1/leads
  router.post("/", requireScope("leads:write"), validate({
    name: { required: true, type: "string", maxLength: 255 },
    phone: { type: "string" },
    email: { type: "string" },
    source: { type: "string" },
    priority: { type: "string", enum: ["baixa", "media", "alta", "urgente"] },
    notes: { type: "string" },
    assigned_to: { type: "string" },
    services_of_interest: { type: "array" },
    estimated_value: { type: "number" },
  }), async (req, res, next) => {
    try {
      const clinicId = req.clinicId;

      // Resolve pipeline default da clinica + sua stage inicial
      const defaultPipelines = await sbFetch(
        `pipelines?clinic_id=eq.${clinicId}&is_default=eq.true&limit=1&select=id`, "GET"
      );
      const pipelineId = defaultPipelines?.[0]?.id || null;

      const stages = pipelineId
        ? await sbFetch(
            `pipeline_stages?pipeline_id=eq.${pipelineId}&stage_type=eq.initial&limit=1&select=name`, "GET"
          )
        : await sbFetch(
            `pipeline_stages?clinic_id=eq.${clinicId}&stage_type=eq.initial&limit=1&select=name`, "GET"
          );
      const initialStage = stages?.[0]?.name || "Novo Lead";

      const lead = {
        clinic_id: clinicId,
        pipeline_id: pipelineId,
        name: req.body.name,
        phone: req.body.phone?.replace(/\D/g, "") || null,
        email: req.body.email || null,
        source: req.body.source || null,
        priority: req.body.priority || "media",
        notes: req.body.notes || null,
        assigned_to: req.body.assigned_to || null,
        services_of_interest: req.body.services_of_interest || [],
        estimated_value: req.body.estimated_value || 0,
        stage: initialStage,
        status: "novo",
        ai_enabled: true,
        last_interaction_at: new Date().toISOString(),
      };

      const created = await sbFetch("leads", "POST", lead);
      const newLead = created?.[0];

      // Timeline entry
      sbFetch("lead_timeline", "POST", {
        clinic_id: clinicId,
        lead_id: newLead.id,
        event_type: "created",
        description: "Lead criado via API externa",
      }).catch(() => {});

      dispatchWebhooks(sbFetch, clinicId, "lead.created", newLead);

      res.status(201).json({ data: newLead });
    } catch (err) { next(err); }
  });

  // PATCH /api/v1/leads/:id
  router.patch("/:id", requireScope("leads:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `leads?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Lead not found" } });

      const allowed = [
        "name", "phone", "email", "status", "stage", "source", "notes", "priority",
        "assigned_to", "ai_enabled", "estimated_value", "conversion_probability",
        "expected_conversion_date", "objections", "services_of_interest", "loss_reason",
      ];
      const updates = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) {
          updates[key] = key === "phone" && typeof req.body[key] === "string"
            ? req.body[key].replace(/\D/g, "")
            : req.body[key];
        }
      }
      updates.updated_at = new Date().toISOString();

      const updated = await sbFetch(`leads?id=eq.${req.params.id}`, "PATCH", updates);
      const result = updated?.[0] || { id: req.params.id, ...updates };

      dispatchWebhooks(sbFetch, req.clinicId, "lead.updated", result);

      res.json({ data: result });
    } catch (err) { next(err); }
  });

  // DELETE /api/v1/leads/:id
  router.delete("/:id", requireScope("leads:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `leads?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Lead not found" } });

      await sbFetch(`leads?id=eq.${req.params.id}`, "DELETE");

      dispatchWebhooks(sbFetch, req.clinicId, "lead.deleted", { id: req.params.id });

      res.status(204).end();
    } catch (err) { next(err); }
  });

  return router;
}
