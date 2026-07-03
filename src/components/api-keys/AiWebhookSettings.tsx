import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, Save, Play, Circle, Loader2 } from "lucide-react";
import { useAiWebhookUrl, useUpdateAiWebhookUrl, useTestAiWebhook } from "@/hooks/useAiWebhook";

const EXAMPLE_PAYLOAD = `{
  "event": "ai.toggle",
  "lead": {
    "id": "uuid",
    "name": "Nome do Lead",
    "phone": "5534999999999",
    "email": "lead@email.com",
    "stage": "Novo Lead",
    "status": "novo",
    "ai_enabled": true,
    "source": "whatsapp",
    "notes": null,
    "priority": "media",
    "chat_link": "https://app-ventturehealth.g1qdop.easypanel.host/crm/chat/uuid"
  },
  "operation": "activate | deactivate",
  "clinic_id": "uuid",
  "timestamp": "2026-03-06T12:00:00.000Z"
}`;

const AiWebhookSettings = () => {
  const { data: currentUrl, isLoading } = useAiWebhookUrl();
  const updateUrl = useUpdateAiWebhookUrl();
  const testWebhook = useTestAiWebhook();
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (currentUrl !== undefined) {
      setUrl(currentUrl || "");
    }
  }, [currentUrl]);

  const isConfigured = !!currentUrl;
  const hasChanges = url !== (currentUrl || "");

  const handleSave = () => {
    updateUrl.mutate(url || null);
  };

  const handleTest = () => {
    testWebhook.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Bot className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-lg">Webhook de IA</CardTitle>
                <CardDescription>
                  Configure a URL para receber notificações quando o toggle de IA for alterado em um lead.
                </CardDescription>
              </div>
            </div>
            <Badge variant={isConfigured ? "default" : "secondary"} className="gap-1.5">
              <Circle className={`h-2 w-2 fill-current ${isConfigured ? "text-green-500" : "text-gray-400"}`} />
              {isConfigured ? "Configurado" : "Não configurado"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="https://seu-servidor.com/webhook"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleSave} disabled={updateUrl.isPending || !hasChanges} className="gap-2">
              {updateUrl.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </Button>
            <Button
              variant="outline"
              onClick={handleTest}
              disabled={testWebhook.isPending || !isConfigured}
              className="gap-2"
            >
              {testWebhook.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Testar
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Quando o toggle de IA for ativado ou desativado para um lead no CRM, enviaremos um POST para esta URL com os dados do lead e a operação.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Formato do Payload</CardTitle>
          <CardDescription>
            O JSON abaixo será enviado via POST para a URL configurada.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto font-mono">
            {EXAMPLE_PAYLOAD}
          </pre>
          <div className="mt-4 space-y-2 text-sm text-muted-foreground">
            <p><strong>event:</strong> <code className="bg-muted px-1 rounded">ai.toggle</code> (produção) ou <code className="bg-muted px-1 rounded">ai.toggle.test</code> (teste)</p>
            <p><strong>operation:</strong> <code className="bg-muted px-1 rounded">activate</code> quando IA é ligada, <code className="bg-muted px-1 rounded">deactivate</code> quando desligada</p>
            <p><strong>lead:</strong> Dados completos do lead no momento da alteração</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AiWebhookSettings;
