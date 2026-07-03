import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  createAppointmentNotifications,
  handleCancellationNotifications,
} from "@/hooks/useNotifications";
import { pushAppointmentToGoogle } from "@/hooks/useGoogleCalendar";

export interface AppointmentWithDetails {
  id: string;
  clinic_id: string;
  patient_id: string | null;
  professional_id: string | null;
  date: string;
  duration_minutes: number | null;
  status: string;
  kind: AppointmentKind;
  title: string | null;
  type: string | null;
  appointment_type: string | null;
  reason: string | null;
  internal_notes: string | null;
  notes: string | null;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  created_at: string;
  updated_at: string;
  patient: {
    id: string;
    full_name: string;
    phone: string | null;
    cpf: string | null;
    date_of_birth: string | null;
  } | null;
  professional: {
    id: string;
    name: string;
    specialty: string | null;
    color_hex: string | null;
  } | null;
}

export interface Professional {
  id: string;
  clinic_id: string;
  user_id: string | null;
  name: string;
  specialty: string | null;
  color_hex: string | null;
  is_active: boolean;
}

export interface StatusHistoryEntry {
  id: string;
  appointment_id: string;
  from_status: string | null;
  to_status: string;
  changed_by: string | null;
  notes: string | null;
  changed_at: string;
}

export const STATUS_COLORS: Record<string, string> = {
  agendada: "#3B82F6",
  confirmada: "#22C55E",
  em_atendimento: "#F59E0B",
  realizada: "#6B7280",
  cancelada: "#EF4444",
};

/** Tipo de item no calendário (coluna appointments.kind). */
export type AppointmentKind = "appointment" | "block" | "reminder" | "event";

export const KIND_LABELS: Record<AppointmentKind, string> = {
  appointment: "Agendamento",
  block: "Bloqueio",
  reminder: "Lembrete",
  event: "Evento",
};

/** Cor de fallback por tipo (usada quando não é um agendamento de paciente,
 *  que segue a cor do status/profissional). */
export const KIND_COLORS: Record<AppointmentKind, string> = {
  appointment: "#3B82F6",
  block: "#64748B", // slate — bloqueio neutro/hachurado
  reminder: "#A855F7", // roxo suave só pra lembrete (acento, não a primária)
  event: "#0EA5E9", // sky — evento interno
};

export const STATUS_LABELS: Record<string, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  em_atendimento: "Em Atendimento",
  realizada: "Realizada",
  cancelada: "Cancelada",
};

export interface AdvancedFilterParams {
  statuses?: string[];
  types?: string[];
  patientSearch?: string;
}

export const useAppointments = (
  startDate: string,
  endDate: string,
  professionalIds?: string[],
  advancedFilters?: AdvancedFilterParams
) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["appointments", clinicId, startDate, endDate, professionalIds, advancedFilters],
    queryFn: async () => {
      if (!clinicId) return [];

      let query = supabase
        .from("appointments")
        .select(`
          *,
          patient:patients!appointments_patient_id_fkey(id, full_name, phone, cpf, date_of_birth)
        `)
        .eq("clinic_id", clinicId)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date", { ascending: true });

      if (professionalIds && professionalIds.length > 0) {
        query = query.in("professional_id", professionalIds);
      }

      if (advancedFilters?.statuses && advancedFilters.statuses.length > 0) {
        query = query.in("status", advancedFilters.statuses);
      }

      if (advancedFilters?.types && advancedFilters.types.length > 0) {
        query = query.or(`type.in.(${advancedFilters.types.join(",")}),appointment_type.in.(${advancedFilters.types.join(",")})`);
      }

      if (advancedFilters?.patientSearch) {
        const search = `%${advancedFilters.patientSearch}%`;
        query = query.or(`full_name.ilike.${search},cpf.ilike.${search}`, { referencedTable: "patients" });
      }

      const { data, error } = await query;
      if (error) throw error;

      const { data: profs } = await supabase
        .from("professionals")
        .select("id, name, specialty, color_hex")
        .eq("clinic_id", clinicId)
        .eq("is_active", true);

      const profMap = new Map((profs || []).map((p: any) => [p.id, p]));

      return (data || []).map((a: any) => ({
        ...a,
        professional: a.professional_id ? profMap.get(a.professional_id) || null : null,
      })) as AppointmentWithDetails[];
    },
    enabled: !!clinicId,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
};

export const useActiveProfessionals = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["professionals", clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("professionals")
        .select("*")
        .eq("clinic_id", clinicId)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return (data || []) as Professional[];
    },
    enabled: !!clinicId,
    staleTime: 10 * 60 * 1000, // 10 min - professionals rarely change
  });
};

export const useCreateAppointment = () => {
  const qc = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      clinic_id: string;
      patient_id?: string;
      professional_id?: string;
      date: string;
      duration_minutes: number;
      status?: string;
      kind?: AppointmentKind;
      title?: string;
      type?: string;
      appointment_type?: string;
      reason?: string;
      internal_notes?: string;
      notes?: string;
    }) => {
      const status = data.status || "agendada";
      const { data: appt, error } = await supabase
        .from("appointments")
        .insert({ ...data, patient_id: data.patient_id || null, status })
        .select()
        .single();
      if (error) throw error;

      // Record status history
      await supabase.from("appointment_status_history").insert({
        appointment_id: appt.id,
        from_status: null,
        to_status: status,
        changed_by: user?.id || null,
      });

      // Create notifications (confirmacao + lembretes)
      if (data.patient_id) {
        try {
          const { data: patient } = await supabase
            .from("patients")
            .select("phone")
            .eq("id", data.patient_id)
            .single();

          await createAppointmentNotifications(
            data.clinic_id,
            appt.id,
            appt.date,
            patient?.phone || null
          );
        } catch (notifErr) {
          console.error("Error creating notifications:", notifErr);
        }
      }

      // Sync to Google Calendar (fire-and-forget com warning em caso de falha)
      pushAppointmentToGoogle(data.clinic_id, appt.id).then((result) => {
        if (!result.synced && result.error) {
          toast.warning(
            "Agendamento salvo, mas falhou ao sincronizar com Google Calendar. Verifique a conexão em Configurações.",
          );
        }
      });

      return appt;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Agendamento criado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao criar agendamento: ${e.message}`),
  });
};

export const useUpdateAppointmentStatus = () => {
  const qc = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      fromStatus,
      toStatus,
      notes,
      cancellationReason,
    }: {
      id: string;
      fromStatus: string;
      toStatus: string;
      notes?: string;
      cancellationReason?: string;
    }) => {
      const updateData: Record<string, any> = { status: toStatus };
      if (toStatus === "cancelada") {
        updateData.cancelled_at = new Date().toISOString();
        updateData.cancelled_by = user?.id;
        updateData.cancellation_reason = cancellationReason || null;
      }

      const { data: apptData, error } = await supabase
        .from("appointments")
        .update(updateData)
        .eq("id", id)
        .select("clinic_id, patient_id")
        .single();
      if (error) throw error;

      await supabase.from("appointment_status_history").insert({
        appointment_id: id,
        from_status: fromStatus,
        to_status: toStatus,
        changed_by: user?.id || null,
        notes: notes || null,
      });

      // Handle cancellation notifications
      if (toStatus === "cancelada" && apptData) {
        try {
          const { data: patient } = await supabase
            .from("patients")
            .select("phone")
            .eq("id", apptData.patient_id)
            .single();

          await handleCancellationNotifications(
            apptData.clinic_id,
            id,
            patient?.phone || null
          );
        } catch (notifErr) {
          console.error("Error handling cancellation notifications:", notifErr);
        }
      }

      // Sync status change to Google Calendar (fire-and-forget com warning)
      if (apptData) {
        pushAppointmentToGoogle(apptData.clinic_id, id).then((result) => {
          if (!result.synced && result.error) {
            toast.warning(
              "Status atualizado localmente, mas falhou ao sincronizar com Google Calendar.",
            );
          }
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Status atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useStatusHistory = (appointmentId: string | undefined) => {
  return useQuery({
    queryKey: ["status-history", appointmentId],
    queryFn: async () => {
      if (!appointmentId) return [];
      const { data, error } = await supabase
        .from("appointment_status_history")
        .select("*")
        .eq("appointment_id", appointmentId)
        .order("changed_at", { ascending: true });
      if (error) throw error;
      return (data || []) as StatusHistoryEntry[];
    },
    enabled: !!appointmentId,
  });
};

// --- Conflict Detection System ---

export const BUFFER_MINUTES = 10;
export const WORKING_HOURS_START = "07:00";
export const WORKING_HOURS_END = "20:00";
export const MAX_OVERLAP = 2;

export interface AppointmentConflict {
  id: string;
  date: string;
  duration_minutes: number;
  status: string;
  patient_name: string;
  type: string | null;
}

export interface TimeSlot {
  time: string; // "HH:mm"
  label: string;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  conflicts: AppointmentConflict[];
  suggestions: TimeSlot[];
  isOutsideWorkingHours: boolean;
  overlapCount: number;
  exceedsMaxOverlap: boolean;
  isLoading: boolean;
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const useConflictCheck = (
  professionalId: string | undefined,
  date: string | undefined,
  startTime: string | undefined,
  durationMinutes: number | undefined,
  excludeId?: string
): ConflictCheckResult => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  const query = useQuery({
    queryKey: ["conflict-check", professionalId, date, startTime, durationMinutes, excludeId],
    queryFn: async () => {
      if (!professionalId || !date || !startTime || !durationMinutes || !clinicId)
        return { appointments: [] };

      const dayStart = `${date}T00:00:00`;
      const dayEnd = `${date}T23:59:59`;

      const { data, error } = await supabase
        .from("appointments")
        .select("id, date, duration_minutes, status, type, patient:patients!appointments_patient_id_fkey(full_name)")
        .eq("clinic_id", clinicId)
        .eq("professional_id", professionalId)
        .gte("date", dayStart)
        .lte("date", dayEnd)
        .neq("status", "cancelada");

      if (error) throw error;

      const appointments = (data || [])
        .filter((a: any) => !excludeId || a.id !== excludeId)
        .map((a: any) => ({
          id: a.id,
          date: a.date,
          duration_minutes: a.duration_minutes || 30,
          status: a.status,
          type: a.type,
          patient_name: a.patient?.full_name || "Paciente",
        }));

      return { appointments };
    },
    enabled: !!professionalId && !!date && !!startTime && !!durationMinutes,
  });

  const result = useMemo((): Omit<ConflictCheckResult, "isLoading"> => {
    const empty: Omit<ConflictCheckResult, "isLoading"> = {
      hasConflict: false,
      conflicts: [],
      suggestions: [],
      isOutsideWorkingHours: false,
      overlapCount: 0,
      exceedsMaxOverlap: false,
    };

    if (!startTime || !durationMinutes || !date) return empty;

    const allAppts = query.data?.appointments || [];
    const bufferMs = BUFFER_MINUTES * 60000;
    const newStartMs = new Date(`${date}T${startTime}:00`).getTime();
    const newEndMs = newStartMs + durationMinutes * 60000;

    // Working hours check
    const startMins = timeToMinutes(startTime);
    const endMins = startMins + durationMinutes;
    const whStart = timeToMinutes(WORKING_HOURS_START);
    const whEnd = timeToMinutes(WORKING_HOURS_END);
    const isOutsideWorkingHours = startMins < whStart || endMins > whEnd;

    // Conflicts with buffer
    const conflicts: AppointmentConflict[] = allAppts.filter((appt) => {
      const apptStart = new Date(appt.date).getTime();
      const apptEnd = apptStart + appt.duration_minutes * 60000;
      return newStartMs < apptEnd + bufferMs && newEndMs + bufferMs > apptStart;
    });

    // Overlap count (exact overlap, no buffer)
    const overlapCount = allAppts.filter((appt) => {
      const apptStart = new Date(appt.date).getTime();
      const apptEnd = apptStart + appt.duration_minutes * 60000;
      return newStartMs < apptEnd && newEndMs > apptStart;
    }).length;

    // Generate suggestions
    const suggestions: TimeSlot[] = [];
    if (conflicts.length > 0) {
      const slotStart = timeToMinutes(WORKING_HOURS_START);
      const slotEnd = timeToMinutes(WORKING_HOURS_END) - durationMinutes;
      const desiredMins = startMins;

      const freeSlots: { time: string; dist: number }[] = [];

      for (let mins = slotStart; mins <= slotEnd; mins += 15) {
        const slotStartMs = new Date(`${date}T${minutesToTime(mins)}:00`).getTime();
        const slotEndMs = slotStartMs + durationMinutes * 60000;

        const hasOverlap = allAppts.some((appt) => {
          const apptStart = new Date(appt.date).getTime();
          const apptEnd = apptStart + appt.duration_minutes * 60000;
          return slotStartMs < apptEnd + bufferMs && slotEndMs + bufferMs > apptStart;
        });

        if (!hasOverlap) {
          const t = minutesToTime(mins);
          freeSlots.push({ time: t, dist: Math.abs(mins - desiredMins) });
        }
      }

      freeSlots.sort((a, b) => a.dist - b.dist);
      suggestions.push(
        ...freeSlots.slice(0, 5).map((s) => ({ time: s.time, label: s.time }))
      );
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
      suggestions,
      isOutsideWorkingHours,
      overlapCount,
      exceedsMaxOverlap: overlapCount >= MAX_OVERLAP,
    };
  }, [query.data, startTime, durationMinutes, date]);

  return { ...result, isLoading: query.isLoading };
};
