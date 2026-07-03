import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Bell, Save, Eye, MessageSquare } from "lucide-react";
import {
  useNotificationTemplates,
  useUpdateTemplate,
  useToggleTemplate,
  NOTIFICATION_TYPE_LABELS,
  TEMPLATE_PLACEHOLDERS,
  renderTemplatePreview,
} from "@/hooks/useNotifications";

const NotificacoesConfig = () => {
  const { data: templates = [], isLoading } = useNotificationTemplates();
  const updateTemplate = useUpdateTemplate();
  const toggleTemplate = useToggleTemplate();
  const [editedTexts, setEditedTexts] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState<Record<string, boolean>>({});

  const handleTextChange = (id: string, text: string) => {
    setEditedTexts((prev) => ({ ...prev, [id]: text }));
  };

  const handleSave = (id: string, originalText: string) => {
    const text = editedTexts[id] ?? originalText;
    updateTemplate.mutate({ id, template_text: text });
    setEditedTexts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const togglePreview = (id: string) => {
    setShowPreview((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Bell className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Configurações de Notificações</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie os templates de notificações automáticas para agendamentos
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {templates.map((template) => {
          const currentText = editedTexts[template.id] ?? template.template_text;
          const hasChanges = editedTexts[template.id] !== undefined;
          const isPreviewOpen = showPreview[template.id];

          return (
            <Card key={template.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    <CardTitle className="text-sm font-semibold">
                      {NOTIFICATION_TYPE_LABELS[template.type] || template.type}
                    </CardTitle>
                    <Badge
                      variant={template.is_enabled ? "default" : "secondary"}
                      className="text-[10px]"
                    >
                      {template.is_enabled ? "Ativa" : "Desativada"}
                    </Badge>
                  </div>
                  <Switch
                    checked={template.is_enabled}
                    onCheckedChange={(checked) =>
                      toggleTemplate.mutate({ id: template.id, is_enabled: checked })
                    }
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={currentText}
                  onChange={(e) => handleTextChange(template.id, e.target.value)}
                  className="min-h-[80px] text-sm resize-none"
                  disabled={!template.is_enabled}
                />

                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_PLACEHOLDERS.map((p) => (
                    <Badge
                      key={p.key}
                      variant="outline"
                      className="text-[10px] cursor-help"
                      title={p.description}
                    >
                      {p.key}
                    </Badge>
                  ))}
                </div>

                {isPreviewOpen && (
                  <>
                    <Separator />
                    <div className="p-3 rounded-lg bg-muted/50 border">
                      <p className="text-xs font-semibold text-muted-foreground mb-1">
                        Preview da mensagem
                      </p>
                      <p className="text-sm">{renderTemplatePreview(currentText)}</p>
                    </div>
                  </>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => togglePreview(template.id)}
                  >
                    <Eye className="h-3 w-3" />
                    {isPreviewOpen ? "Ocultar preview" : "Preview"}
                  </Button>
                  {hasChanges && (
                    <Button
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={() => handleSave(template.id, template.template_text)}
                      disabled={updateTemplate.isPending}
                    >
                      <Save className="h-3 w-3" />
                      Salvar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {templates.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Nenhum template encontrado. Os templates serão criados automaticamente.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default NotificacoesConfig;
