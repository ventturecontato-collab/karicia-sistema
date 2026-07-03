import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { playNewLeadSound, playReplySound } from "@/utils/sound";
import { showNativeNotification } from "@/utils/notification";

/**
 * Subscribes to Supabase Realtime for leads and lead_messages tables.
 * Uses surgical cache invalidation — only the affected stage column
 * is refetched instead of all leads.
 *
 * Requires REPLICA IDENTITY FULL on the leads table to receive
 * old.stage in UPDATE payloads (set in migration).
 *
 * Also dispatches notification sounds + toast:
 * - Novo lead (leads INSERT): chime ascendente + toast lateral
 * - Resposta (lead_messages INSERT inbound): som curto, sem toast
 * - Supressao: se a mensagem inbound chega logo apos a criacao do lead,
 *   nao toca o som de resposta (o chime de novo lead ja soou).
 */
export function useRealtimeLeads() {
  const { profile } = useAuth();
  const clinicId = profile?.clinic_id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const recentNewLeads = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!clinicId) return;

    const channel = supabase
      .channel(`clinic_${clinicId}_realtime`)
      // ── Leads table: invalidação cirúrgica por stage + notificacao de novo lead ──
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "leads",
          filter: `clinic_id=eq.${clinicId}`,
        },
        (payload) => {
          const newRow = payload.new as Record<string, unknown> | undefined;
          const oldRow = payload.old as Record<string, unknown> | undefined;
          const newStage = newRow?.stage as string | undefined;
          const oldStage = oldRow?.stage as string | undefined;
          const eventType = payload.eventType;

          if (import.meta.env.DEV) {
            console.log(`[realtime] leads ${eventType}`, newRow?.id ?? "");
          }

          // Novo lead → notificacao
          if (eventType === "INSERT" && newRow) {
            const leadId = newRow.id as string | undefined;
            const name = (newRow.name as string) || (newRow.phone as string) || "Novo lead";
            const source = (newRow.source as string) || "";
            const desc = source ? `Chegou via ${source}` : "Acabou de chegar no CRM";
            if (leadId) {
              recentNewLeads.current.add(leadId);
              setTimeout(() => recentNewLeads.current.delete(leadId), 15_000);
            }

            // Aba minimizada/em background: notificacao nativa do SO
            // (toca som via SO, bypassa autoplay policy do browser).
            const tabHidden = typeof document !== "undefined" && document.hidden;
            const sentNative = tabHidden
              ? showNativeNotification({
                  title: `Novo lead: ${name}`,
                  body: desc,
                  tag: leadId ? `lead-${leadId}` : undefined,
                  onClick: () => leadId && navigate(`/crm/chat/${leadId}`),
                })
              : false;

            // Aba visivel ou notificacao nativa indisponivel: toast in-app + Web Audio
            if (!sentNative) {
              playNewLeadSound();
              toast(`Novo lead: ${name}`, {
                description: desc,
                duration: 8000,
                action: leadId
                  ? {
                      label: "Abrir",
                      onClick: () => navigate(`/crm/chat/${leadId}`),
                    }
                  : undefined,
              });
            }
          }

          // Invalidar apenas as colunas afetadas do kanban
          if (newStage) {
            qc.invalidateQueries({ queryKey: ["stage_leads", clinicId, newStage] });
          }
          if (oldStage && oldStage !== newStage) {
            qc.invalidateQueries({ queryKey: ["stage_leads", clinicId, oldStage] });
          }

          // Counts e metrics: só em INSERT/DELETE ou mudança de stage
          if (eventType === "INSERT" || eventType === "DELETE" || oldStage !== newStage) {
            qc.invalidateQueries({ queryKey: ["stage_counts", clinicId] });
            qc.invalidateQueries({ queryKey: ["lead_metrics", clinicId] });
          }

          // Manter compatibilidade com CRMLeadsList e CRMConversations
          qc.invalidateQueries({ queryKey: ["leads"] });
          // Atualizar lead individual (para dialogs que usam useLeadById)
          const leadId = newRow?.id as string | undefined;
          if (leadId) {
            qc.invalidateQueries({ queryKey: ["lead", leadId] });
          }
        }
      )
      // ── Lead messages: som de resposta em inbound + invalidar chat ──
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "lead_messages",
          filter: `clinic_id=eq.${clinicId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined;
          const leadId = row?.lead_id as string | undefined;
          const direction = row?.direction as string | undefined;
          if (import.meta.env.DEV) {
            console.log("[realtime] lead_messages INSERT", direction, leadId);
          }
          if (leadId) {
            qc.invalidateQueries({ queryKey: ["lead_messages", leadId] });
          }
          // Som de resposta: so em inbound, e nao quando o lead acabou de ser
          // criado (pra nao tocar 2 sons — o chime de novo lead ja cobriu).
          if (direction === "inbound" && leadId && !recentNewLeads.current.has(leadId)) {
            playReplySound();
          }
          // NÃO invalida ["leads"] aqui — o trigger do banco atualiza o lead,
          // que dispara o subscription de leads acima automaticamente
        }
      )
      .subscribe((status, err) => {
        if (import.meta.env.DEV) {
          console.log(`[realtime] channel clinic_${clinicId} status:`, status, err ?? "");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [clinicId, qc, navigate]);
}
