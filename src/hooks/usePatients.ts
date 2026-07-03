import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface PatientRow {
  id: string;
  clinic_id: string;
  full_name: string;
  cpf: string | null;
  rg: string | null;
  phone: string | null;
  secondary_phone: string | null;
  email: string | null;
  gender: string | null;
  date_of_birth: string | null;
  marital_status: string | null;
  status: string;
  address: string | null;
  address_number: string | null;
  address_complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  cep: string | null;
  insurance_name: string | null;
  insurance_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  photo_url: string | null;
}

export const usePatients = (search?: string, statusFilter?: string, insuranceFilter?: string, sortBy?: string, page = 0, pageSize = 20) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["patients", clinicId, search, statusFilter, insuranceFilter, sortBy, page, pageSize],
    queryFn: async () => {
      if (!clinicId) return { data: [] as PatientRow[], count: 0 };
      let query = supabase.from("patients").select("*", { count: "exact" }).eq("clinic_id", clinicId);

      if (search) {
        const s = search.replace(/\D/g, "");
        if (s.length >= 3) {
          query = query.or(`full_name.ilike.%${search}%,cpf.ilike.%${s}%,phone.ilike.%${s}%`);
        } else {
          query = query.ilike("full_name", `%${search}%`);
        }
      }
      if (statusFilter && statusFilter !== "todos") {
        query = query.eq("status", statusFilter);
      }
      if (insuranceFilter === "sim") {
        query = query.not("insurance_name", "is", null);
      } else if (insuranceFilter === "nao") {
        query = query.is("insurance_name", null);
      }

      if (sortBy === "name_asc") query = query.order("full_name", { ascending: true });
      else if (sortBy === "name_desc") query = query.order("full_name", { ascending: false });
      else query = query.order("updated_at", { ascending: false });

      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, count, error } = await query;
      if (error) throw error;
      return { data: (data || []) as PatientRow[], count: count || 0 };
    },
    enabled: !!clinicId,
  });
};

export const useCreatePatient = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (patient: Omit<PatientRow, "id" | "created_at" | "updated_at">) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada. Faça login novamente.");
      const { data, error } = await supabase.from("patients").insert(patient).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patients"] });
      toast.success("Paciente cadastrado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao cadastrar: ${e.message}`),
  });
};

export const useUpdatePatient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PatientRow> & { id: string }) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada. Faça login novamente.");
      const { error } = await supabase.from("patients").update(data).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patients"] });
      toast.success("Paciente atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar: ${e.message}`),
  });
};

export const usePatient = (id: string | undefined) => {
  return useQuery({
    queryKey: ["patient", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase.from("patients").select("*").eq("id", id).single();
      if (error) throw error;
      return data as PatientRow;
    },
    enabled: !!id,
  });
};
