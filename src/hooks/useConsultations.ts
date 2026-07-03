import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { format, addDays } from "date-fns";

export interface ConsultationWithDetails {
  id: string;
  clinic_id: string;
  appointment_id: string;
  patient_id: string | null;
  professional_id: string | null;
  status: string;
  chief_complaint: string | null;
  notes: string | null;
  exam_requests: string | null;
  started_at: string | null;
  finished_at: string | null;
  history_current_disease: string | null;
  past_history: string | null;
  current_medications: string | null;
  allergies: string | null;
  physical_exam: Record<string, any>;
  physical_exam_general: string | null;
  physical_exam_specific: string | null;
  diagnoses: Array<{ code: string; description: string; isPrimary: boolean }>;
  conduct: string | null;
  patient_orientations: string | null;
  return_needed: boolean;
  return_date: string | null;
  exams_requested: boolean;
  value: number | null;
  payment_method: string | null;
  payment_status: string;
  financial_transaction_id: string | null;
  created_at: string;
  updated_at: string;
  patient?: {
    id: string;
    full_name: string;
    cpf: string | null;
    phone: string | null;
    email: string | null;
    date_of_birth: string | null;
    insurance_name: string | null;
  } | null;
  professional?: {
    id: string;
    name: string;
    specialty: string | null;
    color_hex: string | null;
  } | null;
  appointment?: {
    id: string;
    date: string;
    duration_minutes: number | null;
    type: string | null;
    appointment_type: string | null;
    reason: string | null;
  } | null;
}

export interface ConsultationFilters {
  search?: string;
  status?: string;
  professionalId?: string;
  dateFrom?: string;
  dateTo?: string;
  paymentStatus?: string;
  quickFilter?: "today" | "tomorrow" | "week" | "agendadas" | "em_andamento" | "finalizadas";
  page?: number;
  pageSize?: number;
}

export const CONSULTATION_STATUS_CONFIG: Record<string, { label: string; color: string; bgClass: string }> = {
  pendente: { label: "Agendada", color: "hsl(228, 100%, 50%)", bgClass: "bg-primary/10 text-primary" },
  confirmada: { label: "Confirmada", color: "hsl(38, 92%, 50%)", bgClass: "bg-warning/10 text-warning" },
  em_atendimento: { label: "Em Andamento", color: "hsl(152, 60%, 42%)", bgClass: "bg-success/10 text-success" },
  finalizada: { label: "Finalizada", color: "hsl(152, 60%, 42%)", bgClass: "bg-success/20 text-success" },
  cancelada: { label: "Cancelada", color: "hsl(0, 72%, 51%)", bgClass: "bg-destructive/10 text-destructive" },
  nao_compareceu: { label: "Não Compareceu", color: "hsl(225, 10%, 45%)", bgClass: "bg-muted text-muted-foreground" },
};

export const useConsultations = (filters?: ConsultationFilters) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["consultations", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return { data: [] as ConsultationWithDetails[], count: 0 };

      // Single query with JOINs instead of N+1
      let query = supabase.from("consultations").select(`
        id, clinic_id, appointment_id, patient_id, professional_id, status,
        chief_complaint, notes, exam_requests, started_at, finished_at,
        history_current_disease, past_history, current_medications, allergies,
        physical_exam, physical_exam_general, physical_exam_specific,
        diagnoses, conduct, patient_orientations, return_needed, return_date,
        exams_requested, value, payment_method, payment_status,
        financial_transaction_id, created_at, updated_at,
        patient:patients!consultations_patient_id_fkey(id, full_name, cpf, phone, email, date_of_birth, insurance_name),
        professional:professionals!consultations_professional_id_fkey(id, name, specialty, color_hex),
        appointment:appointments!consultations_appointment_id_fkey(id, date, duration_minutes, type, appointment_type, reason)
      `).eq("clinic_id", clinicId);

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.professionalId) {
        query = query.eq("professional_id", filters.professionalId);
      }
      if (filters?.paymentStatus) {
        query = query.eq("payment_status", filters.paymentStatus);
      }

      query = query.order("created_at", { ascending: false });

      const { data: rawData, error } = await query;
      if (error) throw error;

      let result = (rawData || []) as ConsultationWithDetails[];

      // Apply date filters
      if (filters?.dateFrom || filters?.dateTo) {
        result = result.filter((c) => {
          const apptDate = c.appointment?.date;
          if (!apptDate) return true;
          const d = new Date(apptDate);
          if (filters.dateFrom && d < new Date(filters.dateFrom)) return false;
          if (filters.dateTo && d > new Date(filters.dateTo + "T23:59:59")) return false;
          return true;
        });
      }

      // Apply search filter
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        result = result.filter(
          (c) =>
            c.patient?.full_name?.toLowerCase().includes(s) ||
            c.patient?.cpf?.includes(s) ||
            c.professional?.name?.toLowerCase().includes(s) ||
            c.chief_complaint?.toLowerCase().includes(s)
        );
      }

      // Apply quick filters
      if (filters?.quickFilter) {
        const now = new Date();
        const todayStr = format(now, "yyyy-MM-dd");
        const tomorrow = addDays(now, 1);
        const tomorrowStr = format(tomorrow, "yyyy-MM-dd");
        const weekEnd = new Date(now);
        weekEnd.setDate(weekEnd.getDate() + 7);

        switch (filters.quickFilter) {
          case "today":
            result = result.filter((c) => c.appointment?.date?.startsWith(todayStr));
            break;
          case "tomorrow":
            result = result.filter((c) => c.appointment?.date?.startsWith(tomorrowStr));
            break;
          case "week":
            result = result.filter((c) => {
              const d = c.appointment?.date ? new Date(c.appointment.date) : null;
              return d && d >= now && d <= weekEnd;
            });
            break;
          case "agendadas":
            result = result.filter((c) => c.status === "pendente" || c.status === "confirmada");
            break;
          case "em_andamento":
            result = result.filter((c) => c.status === "em_atendimento");
            break;
          case "finalizadas":
            result = result.filter((c) => c.status === "finalizada");
            break;
        }
      }

      const totalFiltered = result.length;
      const pg = filters?.page || 0;
      const sz = filters?.pageSize || 20;
      const paginated = result.slice(pg * sz, (pg + 1) * sz);
      return { data: paginated, count: totalFiltered };
    },
    enabled: !!clinicId,
    staleTime: 30_000,
  });
};

export const useConsultation = (id: string | undefined) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["consultation", id],
    queryFn: async () => {
      if (!id || !clinicId) return null;

      const { data, error } = await supabase.from("consultations")
        .select(`
          *,
          patient:patients!consultations_patient_id_fkey(id, full_name, cpf, phone, email, date_of_birth, insurance_name),
          professional:professionals!consultations_professional_id_fkey(id, name, specialty, color_hex),
          appointment:appointments!consultations_appointment_id_fkey(id, date, duration_minutes, type, appointment_type, reason)
        `)
        .eq("id", id)
        .single();
      if (error) throw error;

      return data as ConsultationWithDetails;
    },
    enabled: !!id && !!clinicId,
  });
};

export const useCreateConsultation = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      patient_id: string;
      professional_id?: string;
      date: string;
      duration_minutes: number;
      reason?: string;
      notes?: string;
      internal_notes?: string;
      appointment_type?: string;
      procedure_id?: string | null;
      value?: number;
      payment_method?: string;
      payment_status?: string;
      create_financial?: boolean;
    }) => {
      const clinicId = profile?.clinic_id;
      if (!clinicId) throw new Error("Clínica não encontrada");

      // 1. Create appointment
      const { data: appt, error: apptErr } = await supabase
        .from("appointments")
        .insert({
          clinic_id: clinicId,
          patient_id: data.patient_id,
          professional_id: data.professional_id || null,
          date: data.date,
          duration_minutes: data.duration_minutes,
          status: "agendada",
          type: data.appointment_type || "consulta",
          appointment_type: data.appointment_type || "Consulta",
          reason: data.reason || null,
          internal_notes: data.internal_notes || null,
          notes: data.notes || null,
        })
        .select()
        .single();
      if (apptErr) throw apptErr;

      // 2. Create consultation
      const consultationData = {
        clinic_id: clinicId,
        appointment_id: appt.id,
        patient_id: data.patient_id,
        professional_id: data.professional_id || null,
        chief_complaint: data.reason || null,
        notes: data.notes || null,
        status: "pendente",
        procedure_id: data.procedure_id || null,
        value: data.value || null,
        payment_method: data.payment_method || null,
        payment_status: data.payment_status || "pendente",
      };

      const { data: consultation, error: consErr } = await supabase
        .from("consultations")
        // procedure_id ainda não está nos tipos gerados → cast pontual
        .insert(consultationData as never)
        .select()
        .single();
      if (consErr) throw consErr;

      // 3. Create financial transaction if requested
      if (data.create_financial && data.value && data.value > 0) {
        const { data: txn } = await supabase
          .from("financial_transactions")
          .insert({
            clinic_id: clinicId,
            appointment_id: appt.id,
            type: "receita",
            amount: data.value,
            category: "Consultas",
            description: `Consulta - ${data.reason || "Atendimento"}`,
            payment_method: data.payment_method || null,
            date: data.date.split("T")[0],
            status: data.payment_status === "pago" ? "pago" : "a_receber",
            due_date: data.date.split("T")[0],
          })
          .select()
          .single();

        if (txn) {
          await supabase.from("consultations")
            .update({ financial_transaction_id: txn.id })
            .eq("id", consultation.id);
        }
      }

      // 4. Record timeline
      await supabase.from("consultation_timeline").insert({
        consultation_id: consultation.id,
        clinic_id: clinicId,
        event_type: "agendada",
        description: "Consulta agendada",
        created_by: user?.id || null,
      });

      return consultation;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consultations"] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Consulta agendada com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao agendar consulta: ${e.message}`),
  });
};

export const useUpdateConsultationClinical = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      chief_complaint?: string;
      history_current_disease?: string;
      past_history?: string;
      current_medications?: string;
      allergies?: string;
      physical_exam?: Record<string, any>;
      physical_exam_general?: string;
      physical_exam_specific?: string;
      diagnoses?: Array<{ code: string; description: string; isPrimary: boolean }>;
      conduct?: string;
      patient_orientations?: string;
      return_needed?: boolean;
      return_date?: string;
      exams_requested?: boolean;
      exam_requests?: string;
    }) => {
      const { error } = await supabase.from("consultations")
        .update(data)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consultation"] });
      qc.invalidateQueries({ queryKey: ["consultations"] });
    },
    onError: (e: Error) => toast.error(`Erro ao salvar dados clínicos: ${e.message}`),
  });
};

export const useStartAttendance = () => {
  const qc = useQueryClient();
  const { user, profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("consultations")
        .update({ status: "em_atendimento", started_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;

      // Update appointment status too
      const { data: consultation } = await supabase.from("consultations")
        .select("appointment_id")
        .eq("id", id)
        .single();

      if (consultation?.appointment_id) {
        await supabase
          .from("appointments")
          .update({ status: "em_atendimento" })
          .eq("id", consultation.appointment_id);
      }

      await supabase.from("consultation_timeline").insert({
        consultation_id: id,
        clinic_id: profile?.clinic_id,
        event_type: "iniciada",
        description: "Atendimento iniciado",
        created_by: user?.id || null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consultation"] });
      qc.invalidateQueries({ queryKey: ["consultations"] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Atendimento iniciado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useFinishConsultation = () => {
  const qc = useQueryClient();
  const { user, profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      value,
      payment_method,
      payment_status,
      create_financial,
    }: {
      id: string;
      value?: number;
      payment_method?: string;
      payment_status?: string;
      create_financial?: boolean;
    }) => {
      const clinicId = profile?.clinic_id;
      if (!clinicId) throw new Error("Clínica não encontrada");

      const updateData: any = {
        status: "finalizada",
        finished_at: new Date().toISOString(),
      };
      if (value !== undefined) updateData.value = value;
      if (payment_method) updateData.payment_method = payment_method;
      if (payment_status) updateData.payment_status = payment_status;

      const { error } = await supabase.from("consultations")
        .update(updateData)
        .eq("id", id);
      if (error) throw error;

      // Get consultation for appointment_id
      const { data: consultation } = await supabase.from("consultations")
        .select("appointment_id")
        .eq("id", id)
        .single();

      if (consultation?.appointment_id) {
        await supabase
          .from("appointments")
          .update({ status: "realizada" })
          .eq("id", consultation.appointment_id);
      }

      // Create financial transaction if requested
      if (create_financial && value && value > 0) {
        const { data: txn } = await supabase
          .from("financial_transactions")
          .insert({
            clinic_id: clinicId,
            appointment_id: consultation?.appointment_id || null,
            type: "receita",
            amount: value,
            category: "Consultas",
            description: "Consulta finalizada",
            payment_method: payment_method || null,
            date: format(new Date(), "yyyy-MM-dd"),
            status: payment_status === "pago" ? "pago" : "a_receber",
          })
          .select()
          .single();

        if (txn) {
          await supabase.from("consultations")
            .update({ financial_transaction_id: txn.id })
            .eq("id", id);
        }
      }

      await supabase.from("consultation_timeline").insert({
        consultation_id: id,
        clinic_id: clinicId,
        event_type: "finalizada",
        description: "Consulta finalizada",
        created_by: user?.id || null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["consultation"] });
      qc.invalidateQueries({ queryKey: ["consultations"] });
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["financial"] });
      toast.success("Consulta finalizada com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useConsultationTimeline = (consultationId: string | undefined) => {
  return useQuery({
    queryKey: ["consultation-timeline", consultationId],
    queryFn: async () => {
      if (!consultationId) return [];
      const { data, error } = await supabase.from("consultation_timeline")
        .select("*")
        .eq("consultation_id", consultationId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Array<{
        id: string;
        consultation_id: string;
        event_type: string;
        description: string;
        created_by: string | null;
        created_at: string;
      }>;
    },
    enabled: !!consultationId,
  });
};

export const useConsultationAttachments = (consultationId: string | undefined) => {
  return useQuery({
    queryKey: ["consultation-attachments", consultationId],
    queryFn: async () => {
      if (!consultationId) return [];
      const { data, error } = await supabase.from("consultation_attachments")
        .select("*")
        .eq("consultation_id", consultationId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Array<{
        id: string;
        file_name: string;
        file_url: string;
        file_size: number | null;
        file_type: string | null;
        created_at: string;
      }>;
    },
    enabled: !!consultationId,
  });
};

export const useConsultationSignatures = (consultationId: string | undefined) => {
  return useQuery({
    queryKey: ["consultation-signatures", consultationId],
    queryFn: async () => {
      if (!consultationId) return [];
      const { data, error } = await supabase.from("consultation_signatures")
        .select("*")
        .eq("consultation_id", consultationId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as Array<{
        id: string;
        signer_type: string;
        signer_name: string;
        signer_document: string | null;
        signature_data: string;
        signed_at: string;
        ip_address: string | null;
      }>;
    },
    enabled: !!consultationId,
  });
};
