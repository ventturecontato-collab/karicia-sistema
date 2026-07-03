import { Router } from "express";
import { requireScope } from "../middleware/scopes.js";
import { validate } from "../middleware/validate.js";
import { dispatchWebhooks } from "../helpers/webhookDispatcher.js";

export default function financialRouter(sbFetch, sbFetchWithCount) {
  const router = Router();

  // GET /api/v1/financial
  router.get("/", requireScope("financial:read"), async (req, res, next) => {
    try {
      const { page = 1, pageSize = 20, type, category, status, paymentMethod, dateFrom, dateTo, search, sortBy = "date", sortOrder = "desc" } = req.query;
      const pg = Math.max(1, parseInt(page) || 1);
      const sz = Math.min(100, Math.max(1, parseInt(pageSize) || 20));
      const offset = (pg - 1) * sz;

      const allowedSort = ["date", "amount", "created_at", "due_date"];
      const sort = allowedSort.includes(sortBy) ? sortBy : "date";
      const order = sortOrder === "asc" ? "asc" : "desc";

      let path = `financial_transactions?clinic_id=eq.${req.clinicId}&order=${sort}.${order}`;
      path += `&offset=${offset}&limit=${sz}`;

      if (type && type !== "todos") path += `&type=eq.${encodeURIComponent(type)}`;
      if (category) path += `&category=eq.${encodeURIComponent(category)}`;
      if (status && status !== "todos") path += `&status=eq.${encodeURIComponent(status)}`;
      if (paymentMethod) path += `&payment_method=eq.${encodeURIComponent(paymentMethod)}`;
      if (dateFrom) path += `&date=gte.${encodeURIComponent(dateFrom)}`;
      if (dateTo) path += `&date=lte.${encodeURIComponent(dateTo)}`;
      if (search) path += `&description=ilike.*${encodeURIComponent(search)}*`;

      const { data, total } = await sbFetchWithCount(path);

      res.json({
        data,
        pagination: { page: pg, pageSize: sz, total, totalPages: Math.ceil(total / sz) },
      });
    } catch (err) { next(err); }
  });

  // GET /api/v1/financial/:id
  router.get("/:id", requireScope("financial:read"), async (req, res, next) => {
    try {
      const rows = await sbFetch(
        `financial_transactions?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!rows?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Transaction not found" } });
      res.json({ data: rows[0] });
    } catch (err) { next(err); }
  });

  // POST /api/v1/financial
  router.post("/", requireScope("financial:write"), validate({
    type: { required: true, type: "string", enum: ["receita", "despesa"] },
    amount: { required: true, type: "number" },
    date: { required: true, type: "string" },
    status: { required: true, type: "string", enum: ["pago", "pendente", "a_receber", "vencido"] },
    category: { type: "string" },
    description: { type: "string" },
    payment_method: { type: "string" },
    due_date: { type: "string" },
    payment_date: { type: "string" },
    notes: { type: "string" },
    appointment_id: { type: "string" },
  }), async (req, res, next) => {
    try {
      const b = req.body;
      const tx = await sbFetch("financial_transactions", "POST", {
        clinic_id: req.clinicId,
        type: b.type,
        amount: b.amount,
        date: b.date,
        status: b.status,
        category: b.category || null,
        description: b.description || null,
        payment_method: b.payment_method || null,
        due_date: b.due_date || null,
        payment_date: b.payment_date || null,
        notes: b.notes || null,
        appointment_id: b.appointment_id || null,
      });
      const newTx = tx?.[0];

      dispatchWebhooks(sbFetch, req.clinicId, "financial.created", newTx);

      res.status(201).json({ data: newTx });
    } catch (err) { next(err); }
  });

  // PATCH /api/v1/financial/:id
  router.patch("/:id", requireScope("financial:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `financial_transactions?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Transaction not found" } });

      const allowed = [
        "type", "amount", "category", "description", "payment_method",
        "date", "status", "due_date", "payment_date", "notes",
      ];
      const updates = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      }

      const updated = await sbFetch(`financial_transactions?id=eq.${req.params.id}`, "PATCH", updates);
      const result = updated?.[0] || { id: req.params.id, ...updates };

      dispatchWebhooks(sbFetch, req.clinicId, "financial.updated", result);

      res.json({ data: result });
    } catch (err) { next(err); }
  });

  // DELETE /api/v1/financial/:id
  router.delete("/:id", requireScope("financial:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `financial_transactions?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Transaction not found" } });

      await sbFetch(`financial_transactions?id=eq.${req.params.id}`, "DELETE");

      dispatchWebhooks(sbFetch, req.clinicId, "financial.deleted", { id: req.params.id });

      res.status(204).end();
    } catch (err) { next(err); }
  });

  return router;
}
