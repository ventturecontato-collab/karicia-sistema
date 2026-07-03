import { useEffect, lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Megaphone } from "lucide-react";

const ComunicacaoNotificacoes = lazy(
  () => import("@/components/comunicacao/ComunicacaoNotificacoes"),
);
const ModelosMensagens = lazy(() => import("@/components/comunicacao/ModelosMensagens"));
const CanaisAtendimento = lazy(() => import("@/components/comunicacao/CanaisAtendimento"));

const VALID_TABS = ["notificacoes", "modelos", "canais"] as const;
type Tab = (typeof VALID_TABS)[number];

const loader = (
  <div className="flex min-h-[30vh] items-center justify-center">
    <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const Comunicacao = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as Tab | null;
  const tab: Tab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : "notificacoes";

  useEffect(() => {
    if (!urlTab) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "notificacoes");
      setSearchParams(next, { replace: true });
    }
  }, [urlTab, searchParams, setSearchParams]);

  const handleTabChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2">
          <Megaphone className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">Comunicação</h1>
          <p className="text-sm text-muted-foreground">
            Notificações, modelos de mensagem e canais de atendimento.
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={handleTabChange} className="space-y-4">
        <TabsContent value="notificacoes" className="mt-0">
          <Suspense fallback={loader}>
            <ComunicacaoNotificacoes />
          </Suspense>
        </TabsContent>
        <TabsContent value="modelos" className="mt-0">
          <Suspense fallback={loader}>
            <ModelosMensagens />
          </Suspense>
        </TabsContent>
        <TabsContent value="canais" className="mt-0">
          <Suspense fallback={loader}>
            <CanaisAtendimento />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Comunicacao;
