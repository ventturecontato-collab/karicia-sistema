import { useState } from "react";
import {
  CheckCircle2,
  CalendarClock,
  CalendarCheck,
  CalendarX,
  RefreshCw,
  MessageCircle,
  Eye,
  Save,
  Settings2,
  type LucideIcon,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useNotificationTemplates,
  useUpdateTemplate,
  useToggleTemplate,
  renderTemplatePreview,
  NOTIFICATION_TYPE_LABELS,
  TEMPLATE_PLACEHOLDERS,
  type NotificationTemplate,
} from "@/hooks/useNotifications";

/** Ícone + descrição por tipo de mensagem (mesmos 5 tipos que já existem). */
const TYPE_META: Record<string, { icon: LucideIcon; description: string }> = {
  confirmacao: {
    icon: CheckCircle2,
    description: "Confirma o agendamento assim que ele é criado na agenda.",
  },
  lembrete_1dia: {
    icon: CalendarClock,
    description: "Lembra o paciente da consulta um dia antes do horário.",
  },
  lembrete_1hora: {
    icon: CalendarCheck,
    description: "Lembrete final, enviado uma hora antes da consulta.",
  },
  reagendamento: {
    icon: RefreshCw,
    description: "Avisa o paciente quando a data ou hora do agendamento muda.",
  },
  cancelamento: {
    icon: CalendarX,
    description: "Notifica o paciente quando um agendamento é cancelado.",
  },
};

const ModelosMensagens = () => {
  const { data: templates = [], isLoading } = useNotificationTemplates();
  const updateTemplate = useUpdateTemplate();
  const toggleTemplate = useToggleTemplate();

  const [editing, setEditing] = useState<NotificationTemplate | null>(null);
  const [draft, setDraft] = useState("");

  const openEditor = (t: NotificationTemplate) => {
    setEditing(t);
    setDraft(t.template_text);
  };

  const handleSave = () => {
    if (!editing) return;
    updateTemplate.mutate(
      { id: editing.id, template_text: draft },
      { onSuccess: () => setEditing(null) },
    );
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-52 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => {
          const meta = TYPE_META[t.type] ?? { icon: MessageCircle, description: "" };
          const Icon = meta.icon;
          return (
            <div key={t.id} className="card-premium flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg",
                    t.is_enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <Switch
                  checked={t.is_enabled}
                  onCheckedChange={(checked) =>
                    toggleTemplate.mutate({ id: t.id, is_enabled: checked })
                  }
                />
              </div>

              <h3 className="mt-3 font-display font-semibold leading-tight">
                {NOTIFICATION_TYPE_LABELS[t.type] ?? t.type}
              </h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{meta.description}</p>

              <div className="mt-3 flex items-center gap-1.5">
                <Badge variant="secondary" className="gap-1 text-[10px]">
                  <MessageCircle className="h-3 w-3" />
                  WhatsApp
                </Badge>
                <Badge
                  variant={t.is_enabled ? "default" : "outline"}
                  className="text-[10px]"
                >
                  {t.is_enabled ? "Ativa" : "Desativada"}
                </Badge>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="mt-4 w-full gap-1.5"
                onClick={() => openEditor(t)}
              >
                <Settings2 className="h-4 w-4" />
                Personalizar
              </Button>
            </div>
          );
        })}

        {templates.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
            Nenhum modelo encontrado. Os modelos são criados automaticamente por clínica.
          </div>
        )}
      </div>

      {/* Dialog de personalização (reusa render/preview e placeholders existentes) */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editing ? NOTIFICATION_TYPE_LABELS[editing.type] ?? editing.type : ""}
            </DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="space-y-4">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="min-h-[120px] resize-none text-sm"
                placeholder="Texto da mensagem..."
              />

              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  Variáveis disponíveis (clique no texto para inserir manualmente)
                </p>
                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_PLACEHOLDERS.map((p) => (
                    <Badge key={p.key} variant="outline" className="cursor-help text-[10px]" title={p.description}>
                      {p.key}
                    </Badge>
                  ))}
                </div>
              </div>

              <Separator />
              <div className="rounded-lg border bg-muted/50 p-3">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Eye className="h-3.5 w-3.5" /> Preview
                </p>
                <p className="text-sm">{renderTemplatePreview(draft)}</p>
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
                <Button onClick={handleSave} disabled={updateTemplate.isPending} className="gap-1.5">
                  <Save className="h-4 w-4" />
                  Salvar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ModelosMensagens;
