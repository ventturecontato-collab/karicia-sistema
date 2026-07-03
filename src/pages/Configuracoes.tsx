import { useEffect, lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Settings } from "lucide-react";
import PipelinesTab from "@/components/configuracoes/PipelinesTab";
import UsuariosTab from "@/components/configuracoes/UsuariosTab";
import AgendaTab from "@/components/configuracoes/AgendaTab";
import DocumentosTab from "@/components/configuracoes/DocumentosTab";
import DadosClinicaTab from "@/components/configuracoes/DadosClinicaTab";
import PreferenciasTab from "@/components/configuracoes/PreferenciasTab";
import ProcedimentosTab from "@/components/configuracoes/ProcedimentosTab";
import ConveniosTab from "@/components/configuracoes/ConveniosTab";
import HorariosTab from "@/components/configuracoes/HorariosTab";

const WhatsAppPage = lazy(() => import("@/pages/WhatsApp"));
const NotificacoesConfig = lazy(() => import("@/pages/NotificacoesConfig"));
const ApiKeysPage = lazy(() => import("@/pages/ApiKeys"));

const VALID_TABS = ["dados", "preferencias", "procedimentos", "convenios", "horarios", "pipelines", "agenda", "usuarios", "whatsapp", "notificacoes", "documentos", "api"] as const;
type Tab = (typeof VALID_TABS)[number];

const Configuracoes = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as Tab | null;
  const tab: Tab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : "dados";

  useEffect(() => {
    if (!urlTab) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", "dados");
      setSearchParams(next, { replace: true });
    }
  }, [urlTab, searchParams, setSearchParams]);

  const handleTabChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    setSearchParams(next, { replace: true });
  };

  const loader = (
    <div className="flex min-h-[30vh] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Settings className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Configuracoes</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie pipelines, usuarios e integracoes desta unidade.
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsContent value="dados" className="mt-6">
          <DadosClinicaTab />
        </TabsContent>
        <TabsContent value="preferencias" className="mt-6">
          <PreferenciasTab />
        </TabsContent>
        <TabsContent value="procedimentos" className="mt-6">
          <ProcedimentosTab />
        </TabsContent>
        <TabsContent value="convenios" className="mt-6">
          <ConveniosTab />
        </TabsContent>
        <TabsContent value="horarios" className="mt-6">
          <HorariosTab />
        </TabsContent>
        <TabsContent value="pipelines" className="mt-6">
          <PipelinesTab />
        </TabsContent>
        <TabsContent value="agenda" className="mt-6">
          <AgendaTab />
        </TabsContent>
        <TabsContent value="usuarios" className="mt-6">
          <UsuariosTab />
        </TabsContent>
        <TabsContent value="whatsapp" className="mt-6">
          <Suspense fallback={loader}>
            <WhatsAppPage />
          </Suspense>
        </TabsContent>
        <TabsContent value="notificacoes" className="mt-6">
          <Suspense fallback={loader}>
            <NotificacoesConfig />
          </Suspense>
        </TabsContent>
        <TabsContent value="documentos" className="mt-6">
          <DocumentosTab />
        </TabsContent>
        <TabsContent value="api" className="mt-6">
          <Suspense fallback={loader}>
            <ApiKeysPage />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Configuracoes;
