import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { BarChart3, List, Kanban, MessageSquare, BookOpen, Receipt, TrendingUp } from "lucide-react";
import KanbanWithChat from "@/components/crm/KanbanWithChat";
import CRMLeadsList from "@/components/crm/CRMLeadsList";
import CRMReports from "@/components/crm/CRMReports";
import CRMConversations from "@/components/crm/CRMConversations";
import PlaybookTab from "@/components/crm/PlaybookTab";
import QuotesList from "@/components/crm/QuotesList";
import SalesTab from "@/components/crm/SalesTab";
import { useRealtimeLeads } from "@/hooks/useRealtimeLeads";
import PageHeader from "@/components/shared/PageHeader";

const VALID_TABS = ["pipeline", "mensagens", "leads", "orcamentos", "vendas", "relatorios", "playbook"] as const;
type CrmTab = (typeof VALID_TABS)[number];

const CRM = () => {
  useRealtimeLeads();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as CrmTab | null;
  const initialTab: CrmTab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : "pipeline";
  const [activeTab, setActiveTab] = useState<CrmTab>(initialTab);

  // Sincroniza tab <→ querystring (deep-link e back-nav do PlaybookEdit)
  useEffect(() => {
    if (urlTab && VALID_TABS.includes(urlTab) && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTab]);

  const handleTabChange = (next: string) => {
    const t = next as CrmTab;
    setActiveTab(t);
    // só persiste no URL se NÃO for o default (URL limpo)
    if (t === "pipeline") {
      if (searchParams.has("tab")) {
        searchParams.delete("tab");
        setSearchParams(searchParams, { replace: true });
      }
    } else {
      searchParams.set("tab", t);
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleOpenChat = (leadId: string) => {
    navigate(`/crm/chat/${leadId}`);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="CRM"
        subtitle="Pipeline de vendas com chat integrado"
        icon={<MessageSquare className="h-5 w-5" />}
      />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <ScrollableTabs>
          <TabsList className="inline-flex w-auto">
            <TabsTrigger value="pipeline" className="gap-1.5">
              <Kanban className="h-4 w-4" />
              Pipeline
            </TabsTrigger>
            <TabsTrigger value="mensagens" className="gap-1.5">
              <MessageSquare className="h-4 w-4" />
              Mensagens
            </TabsTrigger>
            <TabsTrigger value="leads" className="gap-1.5">
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">Todos os </span>Leads
            </TabsTrigger>
            <TabsTrigger value="orcamentos" className="gap-1.5">
              <Receipt className="h-4 w-4" />
              Orçamentos
            </TabsTrigger>
            <TabsTrigger value="vendas" className="gap-1.5">
              <TrendingUp className="h-4 w-4" />
              Vendas
            </TabsTrigger>
            <TabsTrigger value="relatorios" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              Relatórios
            </TabsTrigger>
            <TabsTrigger value="playbook" className="gap-1.5">
              <BookOpen className="h-4 w-4" />
              Playbook
            </TabsTrigger>
          </TabsList>
        </ScrollableTabs>

        <TabsContent value="pipeline" className="mt-4">
          <KanbanWithChat />
        </TabsContent>
        <TabsContent value="mensagens" className="mt-4">
          <CRMConversations />
        </TabsContent>
        <TabsContent value="leads" className="mt-4">
          <CRMLeadsList onOpenChat={handleOpenChat} />
        </TabsContent>
        <TabsContent value="orcamentos" className="mt-4">
          <QuotesList />
        </TabsContent>
        <TabsContent value="vendas" className="mt-4">
          <SalesTab />
        </TabsContent>
        <TabsContent value="relatorios" className="mt-4">
          <CRMReports />
        </TabsContent>
        <TabsContent value="playbook" className="mt-4">
          <PlaybookTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CRM;
