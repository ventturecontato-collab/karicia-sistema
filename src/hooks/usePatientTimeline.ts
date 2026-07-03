import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Categoria do evento — define ícone + cor na timeline. */
export type TimelineKind =
  | "consulta"
  | "agendamento"
  | "financeiro"
  | "exame"
  | "documento"
  | "foto"
  | "prescricao"
  | "recall"
  | "cadastro";

export interface PatientTimelineEvent {
  id: string;
  kind: TimelineKind;
  /** Data do evento (ISO). Usada para ordenar desc. */
  date: string;
  title: string;
  description?: string | null;
  /** Status bruto (resolvido em StatusBadge quando presente). */
  status?: string | null;
  /** Valor monetário (eventos financeiros). */
  amount?: number | null;
  /** Sinal do valor: receita (+) ou despesa (−). */
  flow?: "in" | "out";
}

const isValidDate = (v: unknown): v is string =>
  typeof v === "string" && !Number.isNaN(new Date(v).getTime());

/**
 * Agrega o histórico do paciente de várias fontes em uma única linha do tempo
 * (mais recente primeiro). Tudo client-side: cada fonte é uma query scopada por
 * patient_id (a RLS de cada tabela já protege). O financeiro NÃO tem patient_id
 * — liga-se ao paciente via appointment_id, então é buscado em 2 passos.
 */
export const usePatientTimeline = (
  patientId: string | undefined,
  createdAt?: string | null,
) => {
  return useQuery({
    queryKey: ["patient-timeline", patientId],
    enabled: !!patientId,
    staleTime: 60_000,
    queryFn: async (): Promise<PatientTimelineEvent[]> => {
      if (!patientId) return [];

      // 1º passo: agendamentos do paciente (precisamos dos IDs p/ o financeiro).
      const apptRes = await supabase
        .from("appointments")
        .select("id, date, status, type, reason, notes")
        .eq("patient_id", patientId);
      if (apptRes.error) throw apptRes.error;
      const appts = apptRes.data ?? [];
      const apptIds = appts.map((a) => a.id);

      // 2º passo: demais fontes em paralelo (financeiro depende dos apptIds).
      const [fin, exams, prescs, recalls, consents, gallery] = await Promise.all([
        apptIds.length
          ? supabase
              .from("financial_transactions")
              .select("id, date, type, amount, description, category, status")
              .in("appointment_id", apptIds)
          : Promise.resolve({ data: [], error: null } as const),
        supabase
          .from("patient_exams")
          .select("id, exam_date, exam_type, file_name, requesting_doctor")
          .eq("patient_id", patientId),
        supabase
          .from("prescriptions")
          .select("id, created_at, medications, status")
          .eq("patient_id", patientId),
        supabase
          .from("patient_recalls")
          .select("id, due_date, recall_type, status, description")
          .eq("patient_id", patientId),
        supabase
          .from("patient_consents")
          .select("id, signed_at, created_at, revoked_at, witness_name")
          .eq("patient_id", patientId),
        supabase
          .from("gallery_photos")
          .select("id, treatment_date, created_at, procedure_type, description")
          .eq("patient_id", patientId),
      ]);

      const firstError =
        fin.error || exams.error || prescs.error || recalls.error || consents.error || gallery.error;
      if (firstError) throw firstError;

      const events: PatientTimelineEvent[] = [];

      // ── Consultas / Agendamentos ──
      for (const a of appts) {
        if (!isValidDate(a.date)) continue;
        const done = a.status === "realizada" || a.status === "finalizado";
        events.push({
          id: `appt-${a.id}`,
          kind: done ? "consulta" : "agendamento",
          date: a.date,
          title: done ? "Consulta realizada" : "Agendamento",
          description: a.reason || a.type || a.notes || null,
          status: a.status,
        });
      }

      // ── Financeiro (ligado por appointment_id) ──
      for (const t of fin.data ?? []) {
        if (!isValidDate(t.date)) continue;
        const isIncome = t.type === "receita";
        events.push({
          id: `fin-${t.id}`,
          kind: "financeiro",
          date: t.date,
          title: t.description || t.category || (isIncome ? "Recebimento" : "Pagamento"),
          status: t.status,
          amount: t.amount,
          flow: isIncome ? "in" : "out",
        });
      }

      // ── Exames ──
      for (const e of exams.data ?? []) {
        if (!isValidDate(e.exam_date)) continue;
        events.push({
          id: `exam-${e.id}`,
          kind: "exame",
          date: e.exam_date,
          title: `Exame: ${e.exam_type}`,
          description: e.file_name || e.requesting_doctor || null,
        });
      }

      // ── Prescrições ──
      for (const p of prescs.data ?? []) {
        if (!isValidDate(p.created_at)) continue;
        const meds = Array.isArray(p.medications) ? p.medications.length : 0;
        events.push({
          id: `presc-${p.id}`,
          kind: "prescricao",
          date: p.created_at,
          title: "Prescrição emitida",
          description: meds ? `${meds} medicamento${meds === 1 ? "" : "s"}` : null,
          status: p.status,
        });
      }

      // ── Recalls / Retornos ──
      for (const r of recalls.data ?? []) {
        if (!isValidDate(r.due_date)) continue;
        events.push({
          id: `recall-${r.id}`,
          kind: "recall",
          date: r.due_date,
          title: r.recall_type ? `Retorno: ${r.recall_type}` : "Retorno programado",
          description: r.description || null,
          status: r.status,
        });
      }

      // ── Documentos (consentimentos assinados) ──
      for (const c of consents.data ?? []) {
        const when = c.signed_at || c.created_at;
        if (!isValidDate(when)) continue;
        events.push({
          id: `consent-${c.id}`,
          kind: "documento",
          date: when,
          title: "Termo de consentimento",
          description: c.witness_name ? `Testemunha: ${c.witness_name}` : null,
          status: c.revoked_at ? "cancelado" : "assinado",
        });
      }

      // ── Fotos (galeria antes/depois) ──
      for (const g of gallery.data ?? []) {
        const when = g.treatment_date || g.created_at;
        if (!isValidDate(when)) continue;
        events.push({
          id: `photo-${g.id}`,
          kind: "foto",
          date: when,
          title: g.procedure_type ? `Foto: ${g.procedure_type}` : "Foto adicionada",
          description: g.description || null,
        });
      }

      // ── Âncora: cadastro do paciente ──
      if (isValidDate(createdAt)) {
        events.push({
          id: "cadastro",
          kind: "cadastro",
          date: createdAt,
          title: "Paciente cadastrado",
        });
      }

      events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      return events;
    },
  });
};
