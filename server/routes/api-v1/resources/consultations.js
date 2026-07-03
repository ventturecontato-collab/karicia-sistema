import { Router } from "express";
import { requireScope } from "../middleware/scopes.js";
import { validate } from "../middleware/validate.js";
import { dispatchWebhooks } from "../helpers/webhookDispatcher.js";

export default function consultationsRouter(sbFetch, sbFetchWithCount) {
  const router = Router();

  // GET /api/v1/consultations
  router.get("/", requireScope("consultations:read"), async (req, res, next) => {
    try {
      const { page = 1, pageSize = 20, status, professionalId, dateFrom, dateTo, paymentStatus, search } = req.query;
      const pg = Math.max(1, parseInt(page) || 1);
      const sz = Math.min(100, Math.max(1, parseInt(pageSize) || 20));
      const offset = (pg - 1) * sz;

      let path = `consultations?clinic_id=eq.${req.clinicId}&order=created_at.desc`;
      path += `&select=*,patient:patients!consultations_patient_id_fkey(id,full_name,phone,email),professional:professionals!consultations_professional_id_fkey(id,name,specialty),appointment:appointments!consultations_appointment_id_fkey(id,date,duration_minutes,type,reason)`;
      path += `&offset=${offset}&limit=${sz}`;

      if (status) path += `&status=eq.${encodeURIComponent(status)}`;
      if (professionalId) path += `&professional_id=eq.${professionalId}`;
      if (paymentStatus) path += `&payment_status=eq.${encodeURIComponent(paymentStatus)}`;
      if (dateFrom || dateTo) {
        // Filter by appointment date via joined table
        if (dateFrom) path += `&appointment.date=gte.${encodeURIComponent(dateFrom)}`;
        if (dateTo) path += `&appointment.date=lte.${encodeURIComponent(dateTo)}`;
      }

      const { data, total } = await sbFetchWithCount(path);

      res.json({
        data,
        pagination: { page: pg, pageSize: sz, total, totalPages: Math.ceil(total / sz) },
      });
    } catch (err) { next(err); }
  });

  // GET /api/v1/consultations/:id
  router.get("/:id", requireScope("consultations:read"), async (req, res, next) => {
    try {
      const rows = await sbFetch(
        `consultations?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1&select=*,patient:patients!consultations_patient_id_fkey(id,full_name,cpf,phone,email,date_of_birth,insurance_name),professional:professionals!consultations_professional_id_fkey(id,name,specialty,color_hex),appointment:appointments!consultations_appointment_id_fkey(id,date,duration_minutes,type,reason)`,
        "GET"
      );
      if (!rows?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Consultation not found" } });
      res.json({ data: rows[0] });
    } catch (err) { next(err); }
  });

  // POST /api/v1/consultations
  router.post("/", requireScope("consultations:write"), validate({
    patient_id: { required: true, type: "string" },
    date: { required: true, type: "string" },
    duration_minutes: { required: true, type: "number" },
    professional_id: { type: "string" },
    reason: { type: "string" },
    notes: { type: "string" },
    internal_notes: { type: "string" },
    appointment_type: { type: "string" },
    value: { type: "number" },
    payment_method: { type: "string" },
    payment_status: { type: "string", enum: ["pendente", "pago", "a_receber"] },
    create_financial: { type: "boolean" },
  }), async (req, res, next) => {
    try {
      const clinicId = req.clinicId;
      const b = req.body;

      // 1. Create appointment
      const appt = await sbFetch("appointments", "POST", {
        clinic_id: clinicId,
        patient_id: b.patient_id,
        professional_id: b.professional_id || null,
        date: b.date,
        duration_minutes: b.duration_minutes,
        type: b.appointment_type || "consulta",
        reason: b.reason || null,
        internal_notes: b.internal_notes || null,
        status: "confirmado",
        title: b.reason || "Consulta via API",
      });
      const newAppt = appt?.[0];
      if (!newAppt) throw new Error("Failed to create appointment");

      // 2. Create consultation
      const consult = await sbFetch("consultations", "POST", {
        clinic_id: clinicId,
        appointment_id: newAppt.id,
        patient_id: b.patient_id,
        professional_id: b.professional_id || null,
        status: "pendente",
        notes: b.notes || null,
        value: b.value || null,
        payment_method: b.payment_method || null,
        payment_status: b.payment_status || "pendente",
      });
      const newConsult = consult?.[0];

      // 3. Optionally create financial transaction
      if (b.create_financial && b.value && b.value > 0) {
        const tx = await sbFetch("financial_transactions", "POST", {
          clinic_id: clinicId,
          appointment_id: newAppt.id,
          type: "receita",
          amount: b.value,
          category: "Consultas",
          description: b.reason || "Consulta",
          payment_method: b.payment_method || null,
          date: b.date.split("T")[0],
          status: b.payment_status === "pago" ? "pago" : "pendente",
        });
        // Link financial transaction to consultation
        if (tx?.[0]) {
          await sbFetch(`consultations?id=eq.${newConsult.id}`, "PATCH", {
            financial_transaction_id: tx[0].id,
          });
          newConsult.financial_transaction_id = tx[0].id;
        }
      }

      // 4. Timeline entry
      sbFetch("consultation_timeline", "POST", {
        consultation_id: newConsult.id,
        clinic_id: clinicId,
        event_type: "created",
        description: "Consulta criada via API externa",
      }).catch(() => {});

      dispatchWebhooks(sbFetch, clinicId, "consultation.created", newConsult);

      res.status(201).json({ data: newConsult });
    } catch (err) { next(err); }
  });

  // PATCH /api/v1/consultations/:id
  router.patch("/:id", requireScope("consultations:write"), async (req, res, next) => {
    try {
      const existing = await sbFetch(
        `consultations?id=eq.${req.params.id}&clinic_id=eq.${req.clinicId}&limit=1`, "GET"
      );
      if (!existing?.[0]) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Consultation not found" } });

      const allowed = [
        "status", "chief_complaint", "notes", "history_current_disease", "past_history",
        "current_medications", "allergies", "physical_exam", "physical_exam_general",
        "physical_exam_specific", "diagnoses", "conduct", "patient_orientations",
        "return_needed", "return_date", "exams_requested", "exam_requests",
        "value", "payment_method", "payment_status",
      ];
      const updates = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      }

      // Handle status transitions
      if (updates.status === "em_atendimento" && !existing[0].started_at) {
        updates.started_at = new Date().toISOString();
      }
      if (updates.status === "finalizada" && !existing[0].finished_at) {
        updates.finished_at = new Date().toISOString();
      }

      updates.updated_at = new Date().toISOString();

      const updated = await sbFetch(`consultations?id=eq.${req.params.id}`, "PATCH", updates);
      const result = updated?.[0] || { id: req.params.id, ...updates };

      dispatchWebhooks(sbFetch, req.clinicId, "consultation.updated", result);

      res.json({ data: result });
    } catch (err) { next(err); }
  });

  return router;
}
