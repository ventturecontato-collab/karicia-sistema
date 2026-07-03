import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { getAuthHeaders } from "@/lib/authFetch";
import { uazapiCall, notifyUazapiError } from "@/lib/uazapiClient";

interface WaSendResponse {
  id?: string;
  messageId?: string;
  key?: { id?: string };
}

export interface LeadRow {
  id: string;
  clinic_id: string;
  pipeline_id: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  status: string;
  stage: string | null;
  source: string | null;
  notes: string | null;
  priority: string;
  assigned_to: string | null;
  converted_patient_id: string | null;
  ai_enabled: boolean;
  estimated_value: number;
  conversion_probability: number;
  expected_conversion_date: string | null;
  objections: string | null;
  services_of_interest: string[];
  last_interaction_at: string;
  unread_messages: number;
  loss_reason: string | null;
  last_message_content: string | null;
  last_message_direction: string | null;
  lead_score: number | null;
  profile_picture_url: string | null;
  profile_picture_fetched_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PipelineStage {
  id: string;
  clinic_id: string;
  pipeline_id: string;
  name: string;
  color: string;
  position: number;
  is_default: boolean;
  stage_type: 'initial' | 'normal' | 'converted' | 'lost';
  created_at: string;
}

export interface LeadTimelineEvent {
  id: string;
  clinic_id: string;
  lead_id: string;
  event_type: string;
  description: string;
  metadata: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
}

export interface LeadMessage {
  id: string;
  clinic_id: string;
  lead_id: string;
  direction: string;
  content: string;
  message_type: string;
  channel: string;
  status: string;
  sent_by: string | null;
  is_ai_generated: boolean;
  created_at: string;
  media_url?: string | null;
  whatsapp_message_id?: string | null;
  reply_to_message_id?: string | null;
  forwarded_from_message_id?: string | null;
}

export interface MessageReaction {
  id: string;
  clinic_id: string;
  message_id: string;
  emoji: string;
  reacted_by: string | null;
  whatsapp_message_id?: string | null;
  created_at: string;
}

export interface LeadNote {
  id: string;
  clinic_id: string;
  lead_id: string;
  content: string;
  created_by: string | null;
  created_at: string;
}

export interface LeadFilters {
  search?: string;
  stage?: string;
  source?: string;
  priority?: string;
  assigned_to?: string;
  pipeline_id?: string;
  page?: number;
  pageSize?: number;
}

// Pipeline stages — quando pipelineId e fornecido, filtra por aquele pipeline;
// caso contrario, retorna todas as stages da clinica (util no CRMLeadsList / filtros gerais)
export const usePipelineStages = (pipelineId?: string | null) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["pipeline_stages", clinicId, pipelineId ?? null],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from("pipeline_stages")
        .select("*")
        .eq("clinic_id", clinicId)
        .order("position");
      if (pipelineId) query = query.eq("pipeline_id", pipelineId);
      const { data, error } = await query;
      if (error) throw error;
      return data as PipelineStage[];
    },
    enabled: !!clinicId,
  });
};

// Pipeline stage CRUD
export const useCreatePipelineStage = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (stage: { name: string; color: string; position: number; pipeline_id: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { error } = await supabase
        .from("pipeline_stages")
        .insert({
          clinic_id: profile.clinic_id,
          pipeline_id: stage.pipeline_id,
          name: stage.name,
          color: stage.color,
          position: stage.position,
          is_default: false,
          stage_type: "normal",
        });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useUpdatePipelineStage = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, name, color }: { id: string; name: string; color: string }) => {
      const { error } = await supabase.rpc("rename_pipeline_stage", {
        p_stage_id: id,
        p_new_name: name,
        p_new_color: color,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["stage_counts"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDeletePipelineStage = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("pipeline_stages")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useReorderPipelineStages = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (stages: { id: string; position: number }[]) => {
      for (const s of stages) {
        const { error } = await supabase
          .from("pipeline_stages")
          .update({ position: s.position })
          .eq("id", s.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipeline_stages"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Leads list
export const useLeads = (filters?: LeadFilters, options?: { enabled?: boolean }) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["leads", clinicId, filters],
    queryFn: async () => {
      if (!clinicId) return { data: [] as LeadRow[], count: 0 };

      // When searching, use RPC to search across leads + message content
      if (filters?.search) {
        const { data: matchedRows, error: rpcError } = await supabase
          .rpc("search_leads_with_messages", {
            p_clinic_id: clinicId,
            p_search: filters.search,
          });
        if (rpcError) throw rpcError;
        if (!matchedRows || matchedRows.length === 0) return { data: [] as LeadRow[], count: 0, snippets: new Map<string, string>() };

        // Build snippets map from RPC results
        const snippets = new Map<string, string>();
        const ids: string[] = [];
        for (const row of matchedRows as { lead_id: string; matched_snippet: string | null }[]) {
          ids.push(row.lead_id);
          if (row.matched_snippet) snippets.set(row.lead_id, row.matched_snippet);
        }

        let query = supabase.from("leads").select("*", { count: "exact" }).in("id", ids);
        if (filters?.stage) query = query.eq("stage", filters.stage);
        if (filters?.source) query = query.eq("source", filters.source);
        if (filters?.priority) query = query.eq("priority", filters.priority);
        if (filters?.assigned_to) query = query.eq("assigned_to", filters.assigned_to);
        if (filters?.pipeline_id) query = query.eq("pipeline_id", filters.pipeline_id);
        query = query.order("last_interaction_at", { ascending: false });
        const page = filters?.page || 0;
        const size = filters?.pageSize || 20;
        query = query.range(page * size, (page + 1) * size - 1);
        const { data, count, error } = await query;
        if (error) throw error;
        return { data: (data || []) as LeadRow[], count: count || 0, snippets };
      }

      let query = supabase.from("leads").select("*", { count: "exact" }).eq("clinic_id", clinicId);
      if (filters?.stage) query = query.eq("stage", filters.stage);
      if (filters?.source) query = query.eq("source", filters.source);
      if (filters?.priority) query = query.eq("priority", filters.priority);
      if (filters?.assigned_to) query = query.eq("assigned_to", filters.assigned_to);
      if (filters?.pipeline_id) query = query.eq("pipeline_id", filters.pipeline_id);

      query = query.order("last_interaction_at", { ascending: false });
      const page = filters?.page || 0;
      const size = filters?.pageSize || 20;
      query = query.range(page * size, (page + 1) * size - 1);
      const { data, count, error } = await query;
      if (error) throw error;
      return { data: (data || []) as LeadRow[], count: count || 0 };
    },
    enabled: !!clinicId && (options?.enabled !== false),
  });
};

// Single lead by ID
export const useLeadById = (leadId: string | undefined) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["lead", leadId],
    queryFn: async () => {
      if (!clinicId || !leadId) return null;
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .eq("clinic_id", clinicId)
        .single();
      if (error) throw error;
      return data as LeadRow;
    },
    enabled: !!clinicId && !!leadId,
  });
};

// Create lead
export const useCreateLead = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async (lead: { name: string; phone?: string; email?: string; source?: string; priority?: string; notes?: string; assigned_to?: string; estimated_value?: number; pipeline_id?: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Resolver pipeline alvo: explicito ou o default da clinica
      let pipelineId = lead.pipeline_id;
      if (!pipelineId) {
        const { data: defaultPipeline } = await supabase
          .from("pipelines")
          .select("id")
          .eq("clinic_id", profile.clinic_id)
          .eq("is_default", true)
          .maybeSingle();
        pipelineId = defaultPipeline?.id;
      }

      // Buscar stage inicial do pipeline
      let initialStageQuery = supabase
        .from("pipeline_stages")
        .select("name")
        .eq("clinic_id", profile.clinic_id)
        .eq("stage_type", "initial");
      if (pipelineId) initialStageQuery = initialStageQuery.eq("pipeline_id", pipelineId);
      const { data: initialStage } = await initialStageQuery.maybeSingle();

      const { data, error } = await supabase
        .from("leads")
        .insert({
          clinic_id: profile.clinic_id,
          pipeline_id: pipelineId || null,
          name: lead.name,
          phone: lead.phone?.replace(/\D/g, "") || null,
          email: lead.email || null,
          source: lead.source || null,
          priority: lead.priority || "media",
          notes: lead.notes || null,
          assigned_to: lead.assigned_to || null,
          estimated_value: lead.estimated_value || 0,
          stage: initialStage?.name || "Novo Lead",
          status: "novo",
        })
        .select()
        .single();
      if (error) throw error;

      // Timeline event
      await supabase.from("lead_timeline").insert({
        clinic_id: profile.clinic_id,
        lead_id: data.id,
        event_type: "created",
        description: "Lead criado",
        created_by: user?.id || null,
      });

      return data;
    },
    onSuccess: (data) => {
      const stage = data?.stage;
      if (stage) qc.invalidateQueries({ queryKey: ["stage_leads", profile?.clinic_id, stage] });
      qc.invalidateQueries({ queryKey: ["stage_counts", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast.success("Lead cadastrado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Update lead
export const useUpdateLead = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<LeadRow> & { id: string }) => {
      const { error } = await supabase.from("leads").update(data).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Delete lead
export const useDeleteLead = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["stage_counts", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast.success("Lead removido!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Move lead (drag-and-drop ou mover para outro pipeline)
export const useMoveLead = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  const clinicId = profile?.clinic_id;

  return useMutation({
    mutationFn: async ({
      leadId,
      fromStage,
      toStage,
      toPipelineId,
    }: {
      leadId: string;
      fromStage: string;
      toStage: string;
      toPipelineId?: string;
    }) => {
      if (!clinicId) throw new Error("Sem clínica");

      const updatePayload: Record<string, unknown> = {
        stage: toStage,
        updated_at: new Date().toISOString(),
      };
      if (toPipelineId) updatePayload.pipeline_id = toPipelineId;

      const { error } = await supabase
        .from("leads")
        .update(updatePayload)
        .eq("id", leadId);
      if (error) throw error;

      const description = toPipelineId
        ? `Movido para "${toStage}" em outro pipeline`
        : `Movido de "${fromStage}" para "${toStage}"`;

      await supabase.from("lead_timeline").insert({
        clinic_id: clinicId,
        lead_id: leadId,
        event_type: "stage_change",
        description,
        metadata: { from_stage: fromStage, to_stage: toStage, to_pipeline_id: toPipelineId ?? null },
        created_by: user?.id || null,
      });
    },
    onSuccess: (_, vars) => {
      // React Query invalida por prefix: ["stage_leads"] cobre qualquer pipeline/stage.
      // Ao mover entre pipelines precisamos invalidar contagens dos dois pipelines,
      // entao fazemos prefix invalidate sem filtrar por pipelineId.
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["stage_counts", clinicId] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", clinicId] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["lead", vars.leadId] });
      qc.invalidateQueries({ queryKey: ["lead_timeline", vars.leadId] });
    },
    onError: (e: Error) => toast.error(`Erro ao mover lead: ${e.message}`),
  });
};

// Bulk move — mover N leads de uma vez para outro stage e/ou pipeline.
// UPDATE em massa via .in("id", leadIds) + INSERT batch em lead_timeline.
export const useMoveLeadsBatch = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  const clinicId = profile?.clinic_id;

  return useMutation({
    mutationFn: async ({
      leadIds,
      toStage,
      toPipelineId,
    }: {
      leadIds: string[];
      toStage: string;
      toPipelineId?: string;
    }) => {
      if (!clinicId) throw new Error("Sem clínica");
      if (leadIds.length === 0) return { moved: 0 };

      const updatePayload: Record<string, unknown> = {
        stage: toStage,
        updated_at: new Date().toISOString(),
      };
      if (toPipelineId) updatePayload.pipeline_id = toPipelineId;

      const { error: updateErr } = await supabase
        .from("leads")
        .update(updatePayload)
        .in("id", leadIds)
        .eq("clinic_id", clinicId);
      if (updateErr) throw updateErr;

      const description = toPipelineId
        ? `Movido para "${toStage}" em outro pipeline (em lote)`
        : `Movido para "${toStage}" (em lote)`;

      const timelineRows = leadIds.map((leadId) => ({
        clinic_id: clinicId,
        lead_id: leadId,
        event_type: "stage_change",
        description,
        metadata: {
          to_stage: toStage,
          to_pipeline_id: toPipelineId ?? null,
          bulk: true,
        },
        created_by: user?.id || null,
      }));
      // Erro no timeline nao desfaz o update — registra mas nao bloqueia
      const { error: timelineErr } = await supabase
        .from("lead_timeline")
        .insert(timelineRows);
      if (timelineErr) {
        console.warn("[bulk move] timeline insert falhou:", timelineErr.message);
      }

      return { moved: leadIds.length };
    },
    onSuccess: ({ moved }) => {
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["stage_counts", clinicId] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", clinicId] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      toast.success(`${moved} ${moved === 1 ? "lead movido" : "leads movidos"}`);
    },
    onError: (e: Error) => toast.error(`Erro ao mover em lote: ${e.message}`),
  });
};

// Convert lead to patient
export const useConvertLead = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, patientData, leadScore }: { leadId: string; patientData: { full_name: string; phone?: string; email?: string; cpf?: string }; leadScore: number }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Descobre o pipeline do lead para achar a stage "converted" correta
      const { data: leadRow } = await supabase
        .from("leads")
        .select("pipeline_id")
        .eq("id", leadId)
        .maybeSingle();

      if (!leadRow?.pipeline_id) {
        throw new Error("Lead sem pipeline — corrija antes de converter");
      }

      const { data: convertedStage } = await supabase
        .from("pipeline_stages")
        .select("name")
        .eq("clinic_id", profile.clinic_id)
        .eq("pipeline_id", leadRow.pipeline_id)
        .eq("stage_type", "converted")
        .maybeSingle();

      const { data: patient, error: pErr } = await supabase
        .from("patients")
        .insert({
          clinic_id: profile.clinic_id,
          full_name: patientData.full_name,
          phone: patientData.phone || null,
          email: patientData.email || null,
          cpf: patientData.cpf || null,
        })
        .select()
        .single();
      if (pErr) throw pErr;

      const convertedStageName = convertedStage?.name || "Convertido";
      const { error: lErr } = await supabase
        .from("leads")
        .update({ stage: convertedStageName, status: "convertido", converted_patient_id: patient.id, lead_score: leadScore })
        .eq("id", leadId);
      if (lErr) throw lErr;

      await supabase.from("lead_timeline").insert({
        clinic_id: profile.clinic_id,
        lead_id: leadId,
        event_type: "converted",
        description: `Movido para "${convertedStageName}" - Paciente: ${patientData.full_name}`,
        metadata: { patient_id: patient.id },
        created_by: user?.id || null,
      });

      return patient;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["stage_counts", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["lead_metrics", profile?.clinic_id] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["patients"] });
      toast.success("Lead convertido em paciente!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Fetch WhatsApp profile picture for a lead via uazapi proxy
export const useFetchLeadProfilePicture = () => {
  const qc = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, phone }: { leadId: string; phone: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      let cleanNumber = phone.replace(/\D/g, "");
      if (!cleanNumber) throw new Error("Telefone inválido");
      // Brasil: se vier com 10 ou 11 digitos, assume que faltou DDI 55
      if (cleanNumber.length === 10 || cleanNumber.length === 11) {
        cleanNumber = "55" + cleanNumber;
      }

      const res = await fetch("/api/uazapi", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({
          action: "getProfilePicture",
          clinicId: profile.clinic_id,
          number: cleanNumber,
        }),
      });
      if (!res.ok) throw new Error(`Falha ao buscar foto (${res.status})`);
      const data = await res.json();
      const imageUrl: string | null = data?.imagePreview || data?.image || null;

      const { error } = await supabase
        .from("leads")
        .update({
          profile_picture_url: imageUrl,
          profile_picture_fetched_at: new Date().toISOString(),
        })
        .eq("id", leadId);
      if (error) throw error;

      return imageUrl;
    },
    onSuccess: (imageUrl, vars) => {
      qc.invalidateQueries({ queryKey: ["stage_leads"] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["lead", vars.leadId] });
      if (imageUrl) toast.success("Foto atualizada");
      else toast.info("Contato sem foto de perfil no WhatsApp");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Timeline
export const useLeadTimeline = (leadId: string | undefined) => {
  return useQuery({
    queryKey: ["lead_timeline", leadId],
    queryFn: async () => {
      if (!leadId) return [];
      const { data, error } = await supabase
        .from("lead_timeline")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as LeadTimelineEvent[];
    },
    enabled: !!leadId,
  });
};

// Messages
export const useLeadMessages = (leadId: string | undefined) => {
  return useQuery({
    queryKey: ["lead_messages", leadId],
    queryFn: async () => {
      if (!leadId) return [];
      const { data, error } = await supabase
        .from("lead_messages")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as LeadMessage[];
    },
    enabled: !!leadId,
  });
};

// Send message (supports WhatsApp if connected)
export const useSendMessage = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, content, direction = "outbound", phone, replyToMessageId, replyToWhatsappId }: { leadId: string; content: string; direction?: string; phone?: string | null; replyToMessageId?: string; replyToWhatsappId?: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      let channel = "manual";
      let whatsappMessageId: string | null = null;

      // Check if WhatsApp is connected and lead has a phone number
      if (direction === "outbound" && phone) {
        const { data: waInstance } = await supabase
          .from("whatsapp_instances")
          .select("id, status")
          .eq("clinic_id", profile.clinic_id)
          .eq("status", "connected")
          .maybeSingle();

        if (waInstance) {
          // Send via server proxy — credentials fetched server-side
          try {
            const waResponse = await uazapiCall<WaSendResponse>({
              context: "sendText",
              timeoutMs: 30_000,
              body: {
                action: "sendText",
                clinicId: profile.clinic_id,
                number: phone.replace(/\D/g, ""),
                text: content,
                ...(replyToWhatsappId ? { replyid: replyToWhatsappId } : {}),
              },
            });
            channel = "whatsapp";
            whatsappMessageId = waResponse?.id || waResponse?.key?.id || waResponse?.messageId || null;
          } catch (err) {
            // Fallback to manual if WhatsApp fails — toast amigavel
            console.error("[sendText] uazapi falhou, salvando como manual:", err);
            notifyUazapiError(err);
            channel = "manual";
          }
        }
      }

      const insertPayload: Record<string, unknown> = {
        clinic_id: profile.clinic_id,
        lead_id: leadId,
        direction,
        content,
        channel,
        status: channel === "whatsapp" ? "sent" : "delivered",
        sent_by: direction === "outbound" ? user?.id || null : null,
        whatsapp_message_id: whatsappMessageId,
      };
      if (replyToMessageId) insertPayload.reply_to_message_id = replyToMessageId;

      const { error } = await supabase.from("lead_messages").insert(insertPayload);
      if (error) throw error;

      // Update last_interaction_at
      await supabase
        .from("leads")
        .update({ last_interaction_at: new Date().toISOString() })
        .eq("id", leadId);
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lead_messages", vars.leadId] });
      // O trigger update_lead_last_message atualiza o lead no banco,
      // e o realtime captura o UPDATE → invalida stage_leads automaticamente.
      // Mantém ["leads"] para CRMLeadsList/CRMConversations.
      qc.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Send media (audio, image, document, video) via WhatsApp
function fileToBase64(file: File): Promise<string> {
  // Timeout de 30s pra evitar UI travada em arquivos corrompidos.
  // Em 16MB max a leitura normal leva <1s.
  const read = new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const timeout = new Promise<string>((_, reject) =>
    setTimeout(() => reject(new Error("Leitura de arquivo excedeu 30s")), 30_000)
  );
  return Promise.race([read, timeout]);
}

// Limites de tamanho do WhatsApp (com margem de seguranca)
const MEDIA_SIZE_LIMITS: Record<string, number> = {
  image: 5 * 1024 * 1024,       // 5 MB
  video: 16 * 1024 * 1024,      // 16 MB
  audio: 16 * 1024 * 1024,      // 16 MB
  document: 100 * 1024 * 1024,  // 100 MB
};

// Limite a partir do qual nao mandamos base64 inline (evita body gigante).
// Abaixo disso, base64 inline e mais confiavel (uazapi nao precisa baixar
// da Supabase, evita 503 transientes do uazapi tentando buscar URL externa).
const BASE64_INLINE_LIMIT = 2 * 1024 * 1024; // 2 MB

const validateMediaSize = (file: File, type: "image" | "video" | "audio" | "document") => {
  const limit = MEDIA_SIZE_LIMITS[type];
  if (limit && file.size > limit) {
    const limitMB = Math.round(limit / 1024 / 1024);
    const sizeMB = (file.size / 1024 / 1024).toFixed(1);
    throw new Error(
      `Arquivo muito grande (${sizeMB}MB). Limite WhatsApp para ${type}: ${limitMB}MB.`,
    );
  }
};

export const useSendMedia = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, phone, file, type, caption, replyToMessageId, replyToWhatsappId }: {
      leadId: string;
      phone: string;
      file: File;
      type: "audio" | "image" | "document" | "video";
      caption?: string;
      replyToMessageId?: string;
      replyToWhatsappId?: string;
    }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      const { data: waInstance } = await supabase
        .from("whatsapp_instances")
        .select("id, status")
        .eq("clinic_id", profile.clinic_id)
        .eq("status", "connected")
        .maybeSingle();

      if (!waInstance) throw new Error("WhatsApp não conectado");

      // Validacao de tamanho conforme limites do WhatsApp
      validateMediaSize(file, type);

      // Normaliza mimetype: remove "; codecs=..." que o uazapi e o Storage
      // nao aceitam bem (ex: "audio/ogg; codecs=opus" -> "audio/ogg"). Alem
      // disso, se file.type vier vazio (drag-drop de .mov sem info), inferimos
      // por extensao pra nao mandar "application/octet-stream" pro WhatsApp.
      const mimeByExt: Record<string, string> = {
        mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/mp4",
        "3gp": "video/3gpp", avi: "video/x-msvideo", mkv: "video/x-matroska",
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif",
        webp: "image/webp", heic: "image/heic", heif: "image/heif", bmp: "image/bmp",
        pdf: "application/pdf", doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        xls: "application/vnd.ms-excel",
        xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ogg: "audio/ogg", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
      };
      const extLower = (file.name.split(".").pop() || "").toLowerCase();
      const fileTypeClean = (file.type || "").split(";")[0].trim();
      const cleanMime = fileTypeClean || mimeByExt[extLower] || "application/octet-stream";

      // Storage upload SEMPRE — serve pra preview/download no chat interno.
      // O payload pra uazapi e decidido depois (base64 inline OU URL signed).
      let mediaUrl: string | null = null;
      try {
        const ext = (extLower || "bin").replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
        const storagePath = `${profile.clinic_id}/${leadId}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("whatsapp-media")
          .upload(storagePath, file, { contentType: cleanMime, upsert: false });
        if (uploadErr) {
          console.error("[sendMedia] Storage upload failed:", uploadErr.message);
          // Nao bloqueia — vamos tentar via base64 mesmo assim
        } else {
          // Bucket e privado — signed URL de 7 dias cobre o download pela
          // uazapi (imediato) e futuros renders no chat (resolveStorageUrl
          // regenera se expirar).
          const { data: signed } = await supabase.storage
            .from("whatsapp-media")
            .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
          mediaUrl = signed?.signedUrl ?? null;
        }
      } catch (storageErr) {
        console.error("[sendMedia] Storage upload error:", storageErr);
        // Continua sem mediaUrl — usa base64
      }

      // Estrategia de payload pro uazapi:
      // - Arquivos pequenos (< 2MB): base64 INLINE — uazapi nao precisa
      //   baixar da Supabase, evita 503/timeout transientes do uazapi
      //   tentando acessar URL externa. Body ~2.7MB ainda passa em nginx.
      // - Arquivos grandes (>= 2MB): URL signed (body fica ~600B). Se o
      //   Storage falhou, fallback pra base64 com aviso.
      let mediaPayload: string;
      if (file.size < BASE64_INLINE_LIMIT) {
        // Pequeno → base64 inline (mais confiavel)
        mediaPayload = await fileToBase64(file);
      } else if (mediaUrl) {
        // Grande + Storage OK → URL
        mediaPayload = mediaUrl;
      } else {
        // Grande + Storage falhou → base64 mesmo (pode estourar)
        toast.warning("Storage indisponível, enviando arquivo grande inline (pode demorar)");
        mediaPayload = await fileToBase64(file);
      }

      let waResponse: WaSendResponse;
      try {
        waResponse = await uazapiCall<WaSendResponse>({
          context: `sendMedia(${type})`,
          timeoutMs: 90_000, // mídia pode demorar
          body: {
            action: "sendMedia",
            clinicId: profile.clinic_id,
            number: phone.replace(/\D/g, ""),
            media: mediaPayload,
            type: type === "audio" ? "ptt" : type,
            mimetype: cleanMime,
            caption: caption || "",
            fileName: file.name,
            ...(replyToWhatsappId ? { replyid: replyToWhatsappId } : {}),
          },
        });
      } catch (err) {
        notifyUazapiError(err);
        throw err;
      }

      const content = type === "audio"
        ? "Audio enviado"
        : type === "image"
          ? caption || "Imagem enviada"
          : type === "video"
            ? caption || "Vídeo enviado"
            : file.name || "Documento enviado";

      const mediaInsert: Record<string, unknown> = {
        clinic_id: profile.clinic_id,
        lead_id: leadId,
        direction: "outbound",
        content,
        message_type: type,
        channel: "whatsapp",
        status: "sent",
        sent_by: user?.id || null,
        whatsapp_message_id: waResponse?.id || waResponse?.key?.id || null,
      };
      if (mediaUrl) mediaInsert.media_url = mediaUrl;
      if (replyToMessageId) mediaInsert.reply_to_message_id = replyToMessageId;

      await supabase.from("lead_messages").insert(mediaInsert);

      await supabase
        .from("leads")
        .update({ last_interaction_at: new Date().toISOString() })
        .eq("id", leadId);
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lead_messages", vars.leadId] });
      qc.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (e: Error) => toast.error(`Erro ao enviar: ${e.message}`),
    // O trigger update_lead_last_message cuida de atualizar o lead no banco
  });
};

// Message reactions
export const useMessageReactions = (leadId: string | undefined) => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["message_reactions", leadId],
    queryFn: async () => {
      if (!leadId || !clinicId) return [];
      // Server-side JOIN: fetch only reactions for messages in this lead
      const { data, error } = await supabase
        .from("message_reactions")
        .select("*, lead_messages!inner(lead_id)")
        .eq("clinic_id", clinicId)
        .eq("lead_messages.lead_id", leadId);
      if (error) throw error;
      return (data || []) as MessageReaction[];
    },
    enabled: !!leadId && !!clinicId,
  });
};

// React to a message
export const useReactToMessage = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ messageId, emoji, whatsappMessageId, phone, leadId }: {
      messageId: string;
      emoji: string;
      whatsappMessageId?: string | null;
      phone?: string | null;
      leadId: string;
    }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      // Send reaction via WhatsApp if message has whatsapp_message_id
      if (whatsappMessageId && phone) {
        const { data: waInstance } = await supabase
          .from("whatsapp_instances")
          .select("id, status")
          .eq("clinic_id", profile.clinic_id)
          .eq("status", "connected")
          .maybeSingle();

        if (waInstance) {
          try {
            await uazapiCall({
              context: "reactMessage",
              timeoutMs: 15_000,
              body: {
                action: "reactMessage",
                clinicId: profile.clinic_id,
                number: phone.replace(/\D/g, ""),
                emoji,
                messageId: whatsappMessageId,
              },
            });
          } catch (err) {
            console.error("[react] WhatsApp reaction failed:", err);
          }
        }
      }

      // Upsert reaction in database
      const { error } = await supabase
        .from("message_reactions")
        .upsert(
          {
            clinic_id: profile.clinic_id,
            message_id: messageId,
            emoji,
            reacted_by: user?.id || null,
          },
          { onConflict: "message_id,reacted_by" }
        );
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["message_reactions", vars.leadId] });
    },
    onError: (e: Error) => toast.error(`Erro ao reagir: ${e.message}`),
  });
};

// Check WhatsApp number
export const useCheckWhatsAppNumber = () => {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (numbers: string[]): Promise<{ exists: boolean; jid?: string; name?: string }> => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      const { data: waInstance } = await supabase
        .from("whatsapp_instances")
        .select("id, status")
        .eq("clinic_id", profile.clinic_id)
        .eq("status", "connected")
        .maybeSingle();

      if (!waInstance) throw new Error("WhatsApp não conectado");

      const data = await uazapiCall<unknown>({
        context: "checkNumber",
        timeoutMs: 15_000,
        body: {
          action: "checkNumber",
          clinicId: profile.clinic_id,
          numbers,
        },
      });
      // uazapi /chat/check returns array of results
      const result = Array.isArray(data)
        ? (data[0] as Record<string, unknown> | undefined)
        : (data as Record<string, unknown> | null);
      return {
        exists: !!result?.exists || !!result?.jid,
        jid: (result?.jid as string | undefined) || undefined,
        name: (result?.name as string | undefined) ||
              (result?.pushName as string | undefined) || undefined,
      };
    },
  });
};

// Notes
export const useLeadNotes = (leadId: string | undefined) => {
  return useQuery({
    queryKey: ["lead_notes", leadId],
    queryFn: async () => {
      if (!leadId) return [];
      const { data, error } = await supabase
        .from("lead_notes")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as LeadNote[];
    },
    enabled: !!leadId,
  });
};

// Add note
export const useAddNote = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ leadId, content }: { leadId: string; content: string }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");
      const { error } = await supabase.from("lead_notes").insert({
        clinic_id: profile.clinic_id,
        lead_id: leadId,
        content,
        created_by: user?.id || null,
      });
      if (error) throw error;

      await supabase.from("lead_timeline").insert({
        clinic_id: profile.clinic_id,
        lead_id: leadId,
        event_type: "note",
        description: content.substring(0, 100),
        created_by: user?.id || null,
      });
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["lead_notes", vars.leadId] });
      qc.invalidateQueries({ queryKey: ["lead_timeline", vars.leadId] });
      toast.success("Nota adicionada!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// Metrics
export const useLeadMetrics = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["lead_metrics", clinicId],
    queryFn: async () => {
      if (!clinicId) return { total: 0, converted: 0, conversionRate: 0, potentialValue: 0, avgDays: 0 };

      const { data, error } = await supabase.rpc("get_lead_metrics", {
        p_clinic_id: clinicId,
      });
      if (error) throw error;

      const row = data?.[0];
      if (!row) return { total: 0, converted: 0, conversionRate: 0, potentialValue: 0, avgDays: 0 };

      return {
        total: Number(row.total),
        converted: Number(row.converted),
        conversionRate: Number(row.conversion_rate),
        potentialValue: Number(row.potential_value),
        avgDays: Number(row.avg_days_to_convert),
      };
    },
    enabled: !!clinicId,
    staleTime: 60_000, // métricas podem ter 1min de delay
  });
};

// Response time metrics — tempo até 1a resposta, tempo médio de resposta, tempo até conversão
export const useResponseTimeMetrics = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["response_time_metrics", clinicId],
    queryFn: async () => {
      if (!clinicId) {
        return { avgFirstResponseSec: null, avgResponseSec: null, avgConversionSec: null };
      }
      const { data, error } = await supabase.rpc("get_response_time_metrics", {
        p_clinic_id: clinicId,
      });
      if (error) throw error;
      const row = data?.[0];
      return {
        avgFirstResponseSec: row?.avg_first_response_seconds ?? null,
        avgResponseSec: row?.avg_response_seconds ?? null,
        avgConversionSec: row?.avg_conversion_seconds != null ? Number(row.avg_conversion_seconds) : null,
      };
    },
    enabled: !!clinicId,
    staleTime: 5 * 60_000,
  });
};

// Report data (sources, loss reasons, monthly evolution) — server-side aggregation
export interface ReportData {
  sources: { name: string; value: number }[];
  loss_reasons: { name: string; value: number }[];
  monthly: { month: string; novos: number; convertidos: number }[];
}

export const useReportData = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["report_data", clinicId],
    queryFn: async () => {
      if (!clinicId) return { sources: [], loss_reasons: [], monthly: [] } as ReportData;
      const { data, error } = await supabase.rpc("get_report_data", {
        p_clinic_id: clinicId,
      });
      if (error) throw error;
      return data as ReportData;
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });
};

// Last message per lead (for Kanban card preview)
export interface LastMessageInfo {
  content: string;
  direction: string;
}

export const useLeadsLastMessages = () => {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;

  return useQuery({
    queryKey: ["leads_last_messages", clinicId],
    queryFn: async () => {
      if (!clinicId) return new Map<string, LastMessageInfo>();
      const { data, error } = await supabase.rpc("get_leads_last_messages", {
        p_clinic_id: clinicId,
      });
      if (error) throw error;
      const map = new Map<string, LastMessageInfo>();
      for (const row of (data || []) as { lead_id: string; last_message_content: string; last_message_direction: string }[]) {
        map.set(row.lead_id, { content: row.last_message_content, direction: row.last_message_direction });
      }
      return map;
    },
    enabled: !!clinicId,
  });
};

// Forward a message to another lead
export const useForwardMessage = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async ({ message, targetLeadId, targetPhone }: {
      message: LeadMessage;
      targetLeadId: string;
      targetPhone: string | null;
    }) => {
      if (!profile?.clinic_id) throw new Error("Sem clínica");

      const isMedia = ["audio", "image", "video", "document"].includes(message.message_type) && message.media_url;
      let channel = "manual";
      let whatsappMessageId: string | null = null;
      let mediaUrl: string | null = null;

      // Check if WhatsApp is connected
      const { data: waInstance } = await supabase
        .from("whatsapp_instances")
        .select("id, status")
        .eq("clinic_id", profile.clinic_id)
        .eq("status", "connected")
        .maybeSingle();

      const canSendWhatsApp = !!waInstance && !!targetPhone;

      if (isMedia && message.media_url) {
        // Forward: passa a URL publica existente direto pro uazapi — zero
        // download/reupload. Body de ~200B em vez de base64 gigante.
        const ext = (message.media_url.split(".").pop() || "bin").split("?")[0];
        if (canSendWhatsApp) {
          try {
            const type = message.message_type === "audio" ? "ptt" : message.message_type;
            const waRes = await uazapiCall<WaSendResponse>({
              context: `forward(${type})`,
              timeoutMs: 60_000,
              body: {
                action: "sendMedia",
                clinicId: profile.clinic_id,
                number: targetPhone!.replace(/\D/g, ""),
                media: message.media_url,
                type,
                caption: "",
                fileName: `forwarded.${ext}`,
              },
            });
            channel = "whatsapp";
            whatsappMessageId = waRes?.id || waRes?.key?.id || null;
          } catch (err) {
            console.error("[forward] media falhou:", err);
            notifyUazapiError(err);
            channel = "manual";
          }
        }

        // Reutiliza a URL original do Supabase Storage em vez de fazer
        // novo upload — mesmo arquivo, poupa banda e espaco duplicado.
        // O bucket e publico, entao a URL funciona cross-lead.
        mediaUrl = message.media_url;
      } else {
        // Text message — send via WhatsApp if possible
        const content = `↪ ${message.content}`;
        if (canSendWhatsApp) {
          try {
            const waRes = await uazapiCall<WaSendResponse>({
              context: "forward(text)",
              timeoutMs: 30_000,
              body: {
                action: "sendText",
                clinicId: profile.clinic_id,
                number: targetPhone!.replace(/\D/g, ""),
                text: content,
              },
            });
            channel = "whatsapp";
            whatsappMessageId = waRes?.id || waRes?.key?.id || null;
          } catch (err) {
            console.error("[forward] text falhou:", err);
            notifyUazapiError(err);
            channel = "manual";
          }
        }
      }

      // Insert forwarded message into database
      const content = isMedia
        ? message.content || `${message.message_type === "audio" ? "Audio" : message.message_type === "image" ? "Imagem" : message.message_type === "video" ? "Vídeo" : "Documento"} encaminhado`
        : `↪ ${message.content}`;

      const { error } = await supabase.from("lead_messages").insert({
        clinic_id: profile.clinic_id,
        lead_id: targetLeadId,
        direction: "outbound",
        content,
        message_type: message.message_type,
        channel,
        status: channel === "whatsapp" ? "sent" : "delivered",
        sent_by: user?.id || null,
        whatsapp_message_id: whatsappMessageId,
        media_url: mediaUrl,
        forwarded_from_message_id: message.id,
      });
      if (error) throw error;

      // Update last_interaction_at
      await supabase
        .from("leads")
        .update({ last_interaction_at: new Date().toISOString() })
        .eq("id", targetLeadId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      // O trigger update_lead_last_message cuida da denormalização
      toast.success("Mensagem encaminhada!");
    },
    onError: (e: Error) => toast.error(`Erro ao encaminhar: ${e.message}`),
  });
};
