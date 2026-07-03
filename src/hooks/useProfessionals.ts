import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { startOfMonth, endOfMonth, format } from "date-fns";

export interface ProfessionalRow {
  id: string;
  clinic_id: string;
  name: string;
  full_name: string | null;
  cpf: string | null;
  rg: string | null;
  birth_date: string | null;
  gender: string | null;
  marital_status: string | null;
  photo_url: string | null;
  phone_primary: string | null;
  phone_secondary: string | null;
  email_personal: string | null;
  email_professional: string | null;
  address: Record<string, unknown> | null;
  professional_type: string | null;
  specialty: string | null;
  primary_specialty: string | null;
  specialties: string[];
  education: unknown[];
  languages: string[];
  biography: string | null;
  professional_interests: string | null;
  color_hex: string | null;
  default_appointment_duration: number;
  appointments_interval: number;
  daily_appointment_limit: number | null;
  default_price: number;
  prices_by_type: Record<string, number> | null;
  prices_by_specialty: Record<string, number> | null;
  employment_type: string | null;
  payment_model: string | null;
  payment_percentage: number | null;
  payment_fixed_amount: number | null;
  payment_monthly_salary: number | null;
  payment_room_rental: number | null;
  payment_notes: string | null;
  accepts_private: boolean;
  accepts_insurance: boolean;
  accepted_insurances: string[];
  is_active: boolean;
  inactive_reason: string | null;
  inactive_notes: string | null;
  inactivated_at: string | null;
  show_on_website: boolean;
  accepts_new_patients: boolean;
  allows_online_booking: boolean;
  started_at: string | null;
  internal_notes: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegistrationRow {
  id: string;
  professional_id: string;
  clinic_id: string;
  council: string;
  registration_number: string;
  state: string;
  rqe: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface ScheduleRow {
  id: string;
  professional_id: string;
  clinic_id: string;
  day_of_week: number;
  is_working: boolean;
  start_time: string | null;
  end_time: string | null;
  break_start_time: string | null;
  break_end_time: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScheduleBlockRow {
  id: string;
  professional_id: string;
  clinic_id: string;
  block_type: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  is_all_day: boolean;
  reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CertificationRow {
  id: string;
  professional_id: string;
  clinic_id: string;
  title: string;
  issuing_organization: string | null;
  issue_year: number | null;
  certificate_url: string | null;
  created_at: string;
}

export const useProfessionals = (search?: string, statusFilter?: string, specialtyFilter?: string, typeFilter?: string, sortBy?: string) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["professionals", clinicId, search, statusFilter, specialtyFilter, typeFilter, sortBy],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase.from("professionals").select("*").eq("clinic_id", clinicId);

      if (search) {
        query = query.or(`name.ilike.%${search}%,specialty.ilike.%${search}%`);
      }
      if (statusFilter === "active") query = query.eq("is_active", true);
      else if (statusFilter === "inactive") query = query.eq("is_active", false);

      if (specialtyFilter && specialtyFilter !== "all") {
        query = query.ilike("specialty", `%${specialtyFilter}%`);
      }
      if (typeFilter && typeFilter !== "all") {
        query = query.eq("professional_type", typeFilter);
      }

      if (sortBy === "name_asc") query = query.order("name", { ascending: true });
      else if (sortBy === "name_desc") query = query.order("name", { ascending: false });
      else query = query.order("name", { ascending: true });

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as ProfessionalRow[];
    },
    enabled: !!clinicId,
  });
};

export const useProfessional = (id: string | undefined) => {
  return useQuery({
    queryKey: ["professional", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase.from("professionals").select("*").eq("id", id).single();
      if (error) throw error;
      return data as ProfessionalRow;
    },
    enabled: !!id,
  });
};

export const useCreateProfessional = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (professional: Record<string, unknown>) => {
      const { data, error } = await supabase.from("professionals").insert(professional).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professionals"] });
      toast.success("Profissional cadastrado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao cadastrar: ${e.message}`),
  });
};

export const useUpdateProfessional = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; [key: string]: unknown }) => {
      const { error } = await supabase.from("professionals").update(data).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["professionals"] });
      qc.invalidateQueries({ queryKey: ["professional", vars.id] });
      toast.success("Profissional atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar: ${e.message}`),
  });
};

export const useToggleProfessionalStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_active, reason, notes }: { id: string; is_active: boolean; reason?: string; notes?: string }) => {
      const updateData: Record<string, unknown> = {
        is_active,
        inactive_reason: is_active ? null : reason,
        inactive_notes: is_active ? null : notes,
        inactivated_at: is_active ? null : new Date().toISOString(),
      };
      const { error } = await supabase.from("professionals").update(updateData).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["professionals"] });
      qc.invalidateQueries({ queryKey: ["professional", vars.id] });
      toast.success(vars.is_active ? "Profissional reativado!" : "Profissional desativado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useProfessionalRegistrations = (professionalId: string | undefined) => {
  return useQuery({
    queryKey: ["professional_registrations", professionalId],
    queryFn: async () => {
      if (!professionalId) return [];
      const { data, error } = await supabase
        .from("professional_registrations")
        .select("*")
        .eq("professional_id", professionalId)
        .order("is_primary", { ascending: false });
      if (error) throw error;
      return (data || []) as RegistrationRow[];
    },
    enabled: !!professionalId,
  });
};

export const useCreateRegistration = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reg: Record<string, unknown>) => {
      const { data, error } = await supabase.from("professional_registrations").insert(reg).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["professional_registrations"] });
    },
    onError: (e: Error) => toast.error(`Erro ao salvar registro: ${e.message}`),
  });
};

export const useProfessionalSchedules = (professionalId: string | undefined) => {
  return useQuery({
    queryKey: ["professional_schedules", professionalId],
    queryFn: async () => {
      if (!professionalId) return [];
      const { data, error } = await supabase
        .from("professional_schedules")
        .select("*")
        .eq("professional_id", professionalId)
        .order("day_of_week", { ascending: true });
      if (error) throw error;
      return (data || []) as ScheduleRow[];
    },
    enabled: !!professionalId,
  });
};

export const useUpsertSchedules = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (schedules: Record<string, unknown>[]) => {
      const { error } = await supabase.from("professional_schedules").upsert(schedules as any, { onConflict: "professional_id,day_of_week" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional_schedules"] });
      toast.success("Horários salvos!");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar horários: ${e.message}`),
  });
};

export const useScheduleBlocks = (professionalId: string | undefined) => {
  return useQuery({
    queryKey: ["schedule_blocks", professionalId],
    queryFn: async () => {
      if (!professionalId) return [];
      const { data, error } = await supabase
        .from("schedule_blocks")
        .select("*")
        .eq("professional_id", professionalId)
        .order("start_date", { ascending: true });
      if (error) throw error;
      return (data || []) as ScheduleBlockRow[];
    },
    enabled: !!professionalId,
  });
};

export const useCreateScheduleBlock = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (block: Record<string, unknown>) => {
      const { data, error } = await supabase.from("schedule_blocks").insert(block).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schedule_blocks"] });
      toast.success("Bloqueio adicionado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDeleteScheduleBlock = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("schedule_blocks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schedule_blocks"] });
      toast.success("Bloqueio removido!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useProfessionalStats = (professionalId: string | undefined) => {
  const now = new Date();
  const monthStart = format(startOfMonth(now), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(now), "yyyy-MM-dd");

  return useQuery({
    queryKey: ["professional_stats", professionalId, monthStart],
    queryFn: async () => {
      if (!professionalId) return { consultations: 0, revenue: 0 };

      const { data: appointments, error: appErr } = await supabase
        .from("appointments")
        .select("id, status")
        .eq("professional_id", professionalId)
        .gte("date", monthStart)
        .lte("date", monthEnd + "T23:59:59");

      if (appErr) throw appErr;

      const completed = (appointments || []).filter(a => ["finalizada", "realizada", "completed"].includes(a.status));
      const allAppIds = (appointments || []).map(a => a.id);

      let revenue = 0;
      if (allAppIds.length > 0) {
        const { data: txns, error: txErr } = await supabase
          .from("financial_transactions")
          .select("amount")
          .in("appointment_id", allAppIds)
          .eq("type", "receita");
        if (!txErr && txns) {
          revenue = txns.reduce((sum, t) => sum + Number(t.amount), 0);
        }
      }

      return {
        consultations: completed.length,
        totalAppointments: (appointments || []).length,
        revenue,
      };
    },
    enabled: !!professionalId,
  });
};
