import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Key, Activity, Bot } from "lucide-react";
import ApiKeysList from "@/components/api-keys/ApiKeysList";
import CreateApiKeyDialog from "@/components/api-keys/CreateApiKeyDialog";
import ApiKeyRevealDialog from "@/components/api-keys/ApiKeyRevealDialog";
import ApiKeyLogsTable from "@/components/api-keys/ApiKeyLogsTable";
import AiWebhookSettings from "@/components/api-keys/AiWebhookSettings";

const ApiKeys = () => {
  const [showCreate, setShowCreate] = useState(false);
  const [revealKey, setRevealKey] = useState<string | null>(null);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold">API Keys</h1>
        <p className="text-muted-foreground mt-1">
          Gerencie as chaves de acesso para integrações externas com a API do sistema.
        </p>
      </div>

      <Tabs defaultValue="keys">
        <TabsList>
          <TabsTrigger value="keys" className="gap-2">
            <Key className="h-4 w-4" />
            Chaves
          </TabsTrigger>
          <TabsTrigger value="logs" className="gap-2">
            <Activity className="h-4 w-4" />
            Logs de Acesso
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-2">
            <Bot className="h-4 w-4" />
            IA
          </TabsTrigger>
        </TabsList>

        <TabsContent value="keys" className="mt-4">
          <ApiKeysList onCreateClick={() => setShowCreate(true)} />
        </TabsContent>

        <TabsContent value="logs" className="mt-4">
          <ApiKeyLogsTable />
        </TabsContent>

        <TabsContent value="ai" className="mt-4">
          <AiWebhookSettings />
        </TabsContent>
      </Tabs>

      <CreateApiKeyDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(rawKey) => {
          setShowCreate(false);
          setRevealKey(rawKey);
        }}
      />

      <ApiKeyRevealDialog rawKey={revealKey} onClose={() => setRevealKey(null)} />
    </div>
  );
};

export default ApiKeys;
