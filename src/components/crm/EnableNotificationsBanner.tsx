import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  dismissSoftPrompt,
  requestNotificationPermission,
  shouldShowSoftPrompt,
} from "@/utils/notification";

/**
 * Banner que aparece no topo do CRM pedindo permissao do browser pra
 * mostrar notificacoes nativas de novo lead. So aparece se:
 *   - browser suporta Notification API
 *   - permissao ainda em estado "default" (nao pedida)
 *   - usuario nao dispensou antes
 */
const EnableNotificationsBanner = () => {
  const [visible, setVisible] = useState(false);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    setVisible(shouldShowSoftPrompt());
  }, []);

  if (!visible) return null;

  const handleEnable = async () => {
    setRequesting(true);
    const result = await requestNotificationPermission();
    setRequesting(false);
    setVisible(false);
    if (result === "granted") {
      toast.success("Notificacoes ativadas! Voce sera avisado de novos leads.");
    } else if (result === "denied") {
      toast.error("Permissao negada. Voce pode reativar nas configuracoes do navegador.");
    }
  };

  const handleDismiss = () => {
    dismissSoftPrompt();
    setVisible(false);
  };

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 px-4 py-3">
      <div className="flex items-start gap-3">
        <Bell className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="flex-1 text-sm space-y-2">
          <p className="text-blue-800 dark:text-blue-200">
            <strong>Ativar notificacoes do navegador?</strong> Voce sera avisado de novos
            leads mesmo com a aba minimizada ou outro programa em foco — com som do sistema
            (sem bloqueio do navegador).
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleEnable}
              disabled={requesting}
              className="h-8 gap-1.5"
            >
              <Bell className="h-3.5 w-3.5" />
              Ativar notificacoes
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDismiss}
              disabled={requesting}
              className="h-8"
            >
              Agora nao
            </Button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="shrink-0 rounded p-1 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900"
          title="Fechar"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export default EnableNotificationsBanner;
