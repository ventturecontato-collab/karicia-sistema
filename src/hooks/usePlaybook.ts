import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// ── Tipos do domínio ──────────────────────────────────────────────────────

export type PlaybookMediaType = "image" | "video" | "document";

export interface PlaybookStepLeadMessage {
  id: string;
  step_id: string;
  clinic_id: string;
  body: string;
  order_index: number;
}

export interface PlaybookStepResponse {
  id: string;
  step_id: string;
  clinic_id: string;
  body: string;
  media_path: string | null;
  media_type: PlaybookMediaType | null;
  media_mimetype: string | null;
  media_filename: string | null;
  /** Signed URL gerada em batch pelo hook — não persiste no DB. */
  media_signed_url?: string | null;
  order_index: number;
}

export interface PlaybookStep {
  id: string;
  objection_id: string;
  clinic_id: string;
  order_index: number;
  lead_messages: PlaybookStepLeadMessage[];
  responses: PlaybookStepResponse[];
}

export interface PlaybookObjection {
  id: string;
  clinic_id: string;
  title: string;
  category: string | null;
  description: string | null;
  /** Hex (#rrggbb) — borda esquerda colorida no PlaybookPanel. */
  color: string | null;
  order_index: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  steps: PlaybookStep[];
}

const PLAYBOOK_BUCKET = "playbook-media";
const SIGNED_URL_TTL = 60 * 60 * 24 * 7; // 7 dias

// Tabelas novas: o types.ts gerado ainda não inclui — cast pra `any` pontual.
// (Após o próximo regen de tipos do Supabase, os casts podem sair.)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

// ── Read hooks ────────────────────────────────────────────────────────────

export const usePlaybookObjections = (opts?: { onlyActive?: boolean }) => {
  const { profile } = useAuth();
  const clinicId = profile?.active_clinic_id ?? profile?.clinic_id ?? null;
  const onlyActive = opts?.onlyActive ?? true;

  return useQuery({
    queryKey: ["playbook", clinicId, onlyActive],
    queryFn: async () => {
      if (!clinicId) return [] as PlaybookObjection[];
      let q = sb
        .from("playbook_objections")
        .select(
          `
          *,
          steps:playbook_steps(
            *,
            lead_messages:playbook_step_lead_messages(*),
            responses:playbook_step_responses(*)
          )
        `,
        )
        .eq("clinic_id", clinicId)
        .order("order_index", { ascending: true });
      if (onlyActive) q = q.eq("is_active", true);
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as PlaybookObjection[];

      // Ordena tree
      for (const obj of rows) {
        obj.steps = (obj.steps ?? []).sort((a, b) => a.order_index - b.order_index);
        for (const step of obj.steps) {
          step.lead_messages = (step.lead_messages ?? []).sort(
            (a, b) => a.order_index - b.order_index,
          );
          step.responses = (step.responses ?? []).sort(
            (a, b) => a.order_index - b.order_index,
          );
        }
      }

      // Signed URLs em batch (evita N+1)
      const mediaPaths = rows
        .flatMap((o) => o.steps)
        .flatMap((s) => s.responses)
        .map((r) => r.media_path)
        .filter((p): p is string => !!p);
      if (mediaPaths.length > 0) {
        const { data: signed } = await supabase.storage
          .from(PLAYBOOK_BUCKET)
          .createSignedUrls(mediaPaths, SIGNED_URL_TTL);
        if (signed) {
          const urlByPath = new Map<string, string>();
          for (const item of signed) {
            if (item.path && item.signedUrl) {
              urlByPath.set(item.path, item.signedUrl);
            }
          }
          for (const obj of rows) {
            for (const step of obj.steps) {
              for (const r of step.responses) {
                if (r.media_path) {
                  r.media_signed_url = urlByPath.get(r.media_path) ?? null;
                }
              }
            }
          }
        }
      }
      return rows;
    },
    enabled: !!clinicId,
    staleTime: 30_000,
  });
};

export const usePlaybookObjection = (objectionId: string | undefined) => {
  const { data: list = [], isLoading } = usePlaybookObjections({ onlyActive: false });
  const objection = list.find((o) => o.id === objectionId);
  return { data: objection, isLoading };
};

// ── Mutations simples ─────────────────────────────────────────────────────

interface ObjectionInput {
  title: string;
  category?: string | null;
  description?: string | null;
  color?: string | null;
  order_index?: number;
  is_active?: boolean;
}

export const useDeleteObjection = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb.from("playbook_objections").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["playbook"] });
      toast.success("Objeção removida");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// ── Save atômico (best-effort): árvore completa ──────────────────────────
// Reconciliação por id: 1) upsert objection, 2) delete steps que sumiram,
// 3) upsert steps, 4) recursão pra lead_messages e responses do mesmo jeito.
// Se algo falhar no meio, save é safe pra retry (operações idempotentes).

interface SaveLeadMsgDraft {
  id?: string;
  body: string;
}

interface SaveResponseDraft {
  id?: string;
  body: string;
  media_path?: string | null;
  media_type?: PlaybookMediaType | null;
  media_mimetype?: string | null;
  media_filename?: string | null;
}

interface SaveStepDraft {
  id?: string;
  lead_messages: SaveLeadMsgDraft[];
  responses: SaveResponseDraft[];
}

interface SaveObjectionInput {
  objectionId?: string; // setado = edit; ausente = create
  objection: ObjectionInput;
  steps: SaveStepDraft[];
}

export const useSaveObjection = () => {
  const qc = useQueryClient();
  const { profile, user } = useAuth();
  return useMutation({
    mutationFn: async (input: SaveObjectionInput) => {
      const clinic_id = profile?.active_clinic_id ?? profile?.clinic_id ?? null;
      if (!clinic_id) throw new Error("Sem clínica ativa");

      // 1. Objection
      let objectionId = input.objectionId;
      if (objectionId) {
        const { error } = await sb
          .from("playbook_objections")
          .update({
            title: input.objection.title,
            category: input.objection.category ?? null,
            description: input.objection.description ?? null,
            color: input.objection.color ?? null,
          })
          .eq("id", objectionId);
        if (error) throw error;
      } else {
        const { data, error } = await sb
          .from("playbook_objections")
          .insert({
            clinic_id,
            title: input.objection.title,
            category: input.objection.category ?? null,
            description: input.objection.description ?? null,
            color: input.objection.color ?? null,
            order_index: input.objection.order_index ?? 0,
            is_active: true,
            created_by: user?.id ?? null,
          })
          .select("id")
          .single();
        if (error) throw error;
        objectionId = data!.id as string;
      }

      // 2. Reconciliar steps: deleta os que não estão na lista nova
      const keepStepIds = input.steps.map((s) => s.id).filter(Boolean) as string[];
      const { data: existingSteps } = await sb
        .from("playbook_steps")
        .select("id")
        .eq("objection_id", objectionId);
      const existingStepIds = (existingSteps ?? []).map((s: { id: string }) => s.id);
      const toDeleteSteps = existingStepIds.filter((id: string) => !keepStepIds.includes(id));
      if (toDeleteSteps.length > 0) {
        await sb.from("playbook_steps").delete().in("id", toDeleteSteps);
      }

      // 3. Upsert steps (update existentes / insert novos) e recursão
      for (let i = 0; i < input.steps.length; i++) {
        const draft = input.steps[i];
        let stepId = draft.id;
        if (stepId) {
          const { error } = await sb
            .from("playbook_steps")
            .update({ order_index: i })
            .eq("id", stepId);
          if (error) throw error;
        } else {
          const { data, error } = await sb
            .from("playbook_steps")
            .insert({
              objection_id: objectionId,
              clinic_id,
              order_index: i,
            })
            .select("id")
            .single();
          if (error) throw error;
          stepId = data!.id as string;
        }

        // 3a. Reconciliar lead_messages do step
        const keepLeadIds = draft.lead_messages.map((m) => m.id).filter(Boolean) as string[];
        const { data: existLeads } = await sb
          .from("playbook_step_lead_messages")
          .select("id")
          .eq("step_id", stepId);
        const existLeadIds = (existLeads ?? []).map((m: { id: string }) => m.id);
        const toDeleteLeads = existLeadIds.filter((id: string) => !keepLeadIds.includes(id));
        if (toDeleteLeads.length > 0) {
          await sb.from("playbook_step_lead_messages").delete().in("id", toDeleteLeads);
        }
        for (let j = 0; j < draft.lead_messages.length; j++) {
          const lm = draft.lead_messages[j];
          if (lm.id) {
            const { error } = await sb
              .from("playbook_step_lead_messages")
              .update({ body: lm.body, order_index: j })
              .eq("id", lm.id);
            if (error) throw error;
          } else {
            const { error } = await sb.from("playbook_step_lead_messages").insert({
              step_id: stepId,
              clinic_id,
              body: lm.body,
              order_index: j,
            });
            if (error) throw error;
          }
        }

        // 3b. Reconciliar responses do step
        const keepRespIds = draft.responses.map((r) => r.id).filter(Boolean) as string[];
        const { data: existResps } = await sb
          .from("playbook_step_responses")
          .select("id")
          .eq("step_id", stepId);
        const existRespIds = (existResps ?? []).map((r: { id: string }) => r.id);
        const toDeleteResps = existRespIds.filter((id: string) => !keepRespIds.includes(id));
        if (toDeleteResps.length > 0) {
          await sb.from("playbook_step_responses").delete().in("id", toDeleteResps);
        }
        for (let k = 0; k < draft.responses.length; k++) {
          const r = draft.responses[k];
          const payload = {
            body: r.body,
            media_path: r.media_path ?? null,
            media_type: r.media_type ?? null,
            media_mimetype: r.media_mimetype ?? null,
            media_filename: r.media_filename ?? null,
            order_index: k,
          };
          if (r.id) {
            const { error } = await sb
              .from("playbook_step_responses")
              .update(payload)
              .eq("id", r.id);
            if (error) throw error;
          } else {
            const { error } = await sb.from("playbook_step_responses").insert({
              step_id: stepId,
              clinic_id,
              ...payload,
            });
            if (error) throw error;
          }
        }
      }

      return { objectionId };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["playbook"] });
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};

// ── Storage helpers ───────────────────────────────────────────────────────

interface UploadInput {
  file: File;
  objectionId: string;
  type: PlaybookMediaType;
}

export const useUploadPlaybookMedia = () => {
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ file, objectionId, type }: UploadInput) => {
      const clinicId = profile?.active_clinic_id ?? profile?.clinic_id ?? null;
      if (!clinicId) throw new Error("Sem clínica ativa");
      const extLower = (file.name.split(".").pop() ?? "bin").toLowerCase();
      const ext = extLower.replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
      const path = `${clinicId}/${objectionId}/${crypto.randomUUID()}.${ext}`;
      const cleanMime = (file.type || "").split(";")[0].trim() ||
        "application/octet-stream";
      const { error: uploadErr } = await supabase.storage
        .from(PLAYBOOK_BUCKET)
        .upload(path, file, { contentType: cleanMime, upsert: false });
      if (uploadErr) throw uploadErr;
      const { data: signed } = await supabase.storage
        .from(PLAYBOOK_BUCKET)
        .createSignedUrl(path, SIGNED_URL_TTL);
      return {
        media_path: path,
        media_type: type,
        media_mimetype: cleanMime,
        media_filename: file.name,
        media_signed_url: signed?.signedUrl ?? null,
      };
    },
    onError: (e: Error) => toast.error(`Falha no upload: ${e.message}`),
  });
};

export const useDeletePlaybookMedia = () => {
  return useMutation({
    mutationFn: async (path: string) => {
      const { error } = await supabase.storage.from(PLAYBOOK_BUCKET).remove([path]);
      if (error) throw error;
    },
    onError: (e: Error) => toast.error(`Erro ao remover mídia: ${e.message}`),
  });
};
