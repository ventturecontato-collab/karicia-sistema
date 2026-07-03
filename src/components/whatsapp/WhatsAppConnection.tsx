import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MessageSquare, Loader2, Power, Settings, RefreshCw } from "lucide-react";
import { useWhatsAppInstance, useSaveInstance, useConnectWhatsApp, useDisconnectWhatsApp, useWhatsAppStatus, useCheckStatus } from "@/hooks/useWhatsApp";
import QRCodeDisplay from "./QRCodeDisplay";
import ConnectionStatus from "./ConnectionStatus";

const WhatsAppConnection = () => {
  const { data: instance, isLoading } = useWhatsAppInstance();
  const saveInstance = useSaveInstance();
  const connectWA = useConnectWhatsApp();
  const disconnectWA = useDisconnectWhatsApp();
  const checkStatus = useCheckStatus();

  const isQrPending = instance?.status === "qr_pending";

  // Poll status only when QR pending
  useWhatsAppStatus(isQrPending);

  const [showConfig, setShowConfig] = useState(!instance);
  const [config, setConfig] = useState({
    instance_name: instance?.instance_name || "",
    api_url: instance?.api_url || "",
    api_token: instance?.api_token || "",
    session_key: instance?.session_key || "",
  });

  // Sync config when instance loads
  if (instance && !config.api_url && instance.api_url) {
    setConfig({
      instance_name: instance.instance_name,
      api_url: instance.api_url,
      api_token: instance.api_token,
      session_key: instance.session_key,
    });
  }

  const handleSave = async () => {
    if (!config.instance_name || !config.api_url || !config.api_token || !config.session_key) return;
    await saveInstance.mutateAsync(config);
    setShowConfig(false);
    // After saving, automatically check if already connected on uazapi
    checkStatus.mutate();
  };

  const handleConnect = async () => {
    await connectWA.mutateAsync();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-emerald-500" />
            Conexao WhatsApp
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Conecte seu WhatsApp para enviar e receber mensagens direto pelo CRM
          </p>
        </div>
        {instance && (
          <ConnectionStatus status={instance.status as "connected" | "disconnected" | "qr_pending"} phoneNumber={instance.phone_number} />
        )}
      </div>

      {/* Config Form */}
      {(showConfig || !instance) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Configuracao da Instancia</CardTitle>
            <CardDescription>
              Insira as credenciais da sua instancia uazapi
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nome da Instancia</Label>
                <Input
                  placeholder="numero-principal"
                  value={config.instance_name}
                  onChange={(e) => setConfig((c) => ({ ...c, instance_name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>URL do Servidor</Label>
                <Input
                  placeholder="https://seuservidor.uazapi.com"
                  value={config.api_url}
                  onChange={(e) => setConfig((c) => ({ ...c, api_url: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Token Admin</Label>
                <Input
                  type="password"
                  placeholder="Token admin do servidor"
                  value={config.api_token}
                  onChange={(e) => setConfig((c) => ({ ...c, api_token: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Token da Instancia</Label>
                <Input
                  type="password"
                  placeholder="UUID da instancia"
                  value={config.session_key}
                  onChange={(e) => setConfig((c) => ({ ...c, session_key: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} disabled={saveInstance.isPending || checkStatus.isPending}>
                {(saveInstance.isPending || checkStatus.isPending) ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {checkStatus.isPending ? "Verificando conexao..." : "Salvar Configuracao"}
              </Button>
              {instance && (
                <Button variant="ghost" onClick={() => setShowConfig(false)}>Cancelar</Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Connection Card */}
      {instance && !showConfig && (
        <Card>
          <CardContent className="pt-6">
            {/* Checking status */}
            {checkStatus.isPending && (
              <div className="flex flex-col items-center gap-4 py-8">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
                <p className="text-sm text-muted-foreground">Verificando status da conexao na uazapi...</p>
              </div>
            )}

            {/* Disconnected State */}
            {!checkStatus.isPending && instance.status === "disconnected" && (
              <div className="flex flex-col items-center gap-6 py-8">
                <div className="rounded-full bg-muted p-6">
                  <MessageSquare className="h-12 w-12 text-muted-foreground" />
                </div>
                <div className="text-center">
                  <p className="font-medium">WhatsApp nao conectado</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Clique em conectar para gerar o QR Code, ou verifique se ja esta conectado
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleConnect} disabled={connectWA.isPending} className="bg-emerald-600 hover:bg-emerald-700">
                    {connectWA.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Conectar WhatsApp
                  </Button>
                  <Button variant="outline" onClick={() => checkStatus.mutate()} disabled={checkStatus.isPending}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Verificar Status
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => setShowConfig(true)}>
                    <Settings className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* QR Code State */}
            {!checkStatus.isPending && instance.status === "qr_pending" && (
              <div className="py-6">
                <QRCodeDisplay
                  qrCode={instance.qr_code}
                  onRefresh={handleConnect}
                  isRefreshing={connectWA.isPending}
                />
              </div>
            )}

            {/* Connected State */}
            {!checkStatus.isPending && instance.status === "connected" && (
              <div className="flex flex-col items-center gap-6 py-8">
                <div className="rounded-full bg-emerald-50 p-6 dark:bg-emerald-900/20">
                  <MessageSquare className="h-12 w-12 text-emerald-500" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-emerald-600">WhatsApp Conectado</p>
                  {instance.phone_number && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Numero: +{instance.phone_number}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">
                    Mensagens enviadas pelo CRM serao entregues via WhatsApp
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" onClick={() => disconnectWA.mutate()} disabled={disconnectWA.isPending}>
                    <Power className="h-4 w-4 mr-2" />
                    Desconectar
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setShowConfig(true)}>
                    <Settings className="h-4 w-4 mr-2" />
                    Configuracoes
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default WhatsAppConnection;
