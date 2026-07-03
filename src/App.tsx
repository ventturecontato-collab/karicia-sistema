import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/layout/AppLayout";
import ProtectedRoute from "@/components/shared/ProtectedRoute";
import FeatureGuard from "@/components/shared/FeatureGuard";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import Login from "@/pages/Login";
import WelcomeDashboard from "@/pages/WelcomeDashboard";
import AdminLayout from "@/pages/admin/AdminLayout";

// Lazy-loaded pages
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Pacientes = lazy(() => import("@/pages/Pacientes"));
const PacienteDetalhes = lazy(() => import("@/pages/PacienteDetalhes"));
const Agenda = lazy(() => import("@/pages/Agenda"));
const Financeiro = lazy(() => import("@/pages/Financeiro"));
const Estoque = lazy(() => import("@/pages/Estoque"));
const CRM = lazy(() => import("@/pages/CRM"));
const Galeria = lazy(() => import("@/pages/Galeria"));
const LeadChat = lazy(() => import("@/pages/LeadChat"));
const PlaybookEdit = lazy(() => import("@/pages/PlaybookEdit"));
const NotificacoesConfig = lazy(() => import("@/pages/NotificacoesConfig"));
const Configuracoes = lazy(() => import("@/pages/Configuracoes"));
const Consultas = lazy(() => import("@/pages/Consultas"));
const ConsultaDetalhes = lazy(() => import("@/pages/ConsultaDetalhes"));
const Atendimento = lazy(() => import("@/pages/Atendimento"));
const Profissionais = lazy(() => import("@/pages/Profissionais"));
const ProfissionalDetalhes = lazy(() => import("@/pages/ProfissionalDetalhes"));
const WhatsAppPage = lazy(() => import("@/pages/WhatsApp"));
const ApiKeys = lazy(() => import("@/pages/ApiKeys"));
const Documentacao = lazy(() => import("@/pages/Documentacao"));
const Comunicacao = lazy(() => import("@/pages/Comunicacao"));
const Perfil = lazy(() => import("@/pages/Perfil"));
const Seguranca = lazy(() => import("@/pages/Seguranca"));
const NotFound = lazy(() => import("@/pages/NotFound"));

// Corporate pages
const CorporativoDashboard = lazy(() => import("@/pages/corporativo/Dashboard"));
const CorporativoUnidades = lazy(() => import("@/pages/corporativo/Unidades"));
const CorporativoUnidadeDetalhes = lazy(() => import("@/pages/corporativo/UnidadeDetalhes"));
const CorporativoUnidadeForm = lazy(() => import("@/pages/corporativo/UnidadeForm"));
const CorporativoUsuarios = lazy(() => import("@/pages/corporativo/Usuarios"));
const CorporativoConfiguracoes = lazy(() => import("@/pages/corporativo/Configuracoes"));

// Platform admin pages (cross-clinic)
const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"));
const AdminClinicas = lazy(() => import("@/pages/admin/AdminClinicas"));
const AdminClinicaNova = lazy(() => import("@/pages/admin/AdminClinicaNova"));
const AdminClinicaDetalhe = lazy(() => import("@/pages/admin/AdminClinicaDetalhe"));
const AdminUsuarios = lazy(() => import("@/pages/admin/AdminUsuarios"));
const AdminLogs = lazy(() => import("@/pages/admin/AdminLogs"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const AuthRedirect = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<AuthRedirect><Login /></AuthRedirect>} />
              {/* Platform admin routes — outside AppLayout, no clinic context */}
              <Route element={<ProtectedRoute requiredRoles={["platform_admin"]}><AdminLayout /></ProtectedRoute>}>
                <Route path="/admin" element={<AdminOverview />} />
                <Route path="/admin/clinicas" element={<AdminClinicas />} />
                <Route path="/admin/clinicas/nova" element={<AdminClinicaNova />} />
                <Route path="/admin/clinicas/:id" element={<AdminClinicaDetalhe />} />
                <Route path="/admin/usuarios" element={<AdminUsuarios />} />
                <Route path="/admin/logs" element={<AdminLogs />} />
              </Route>

              <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                {/* Unit-level routes */}
                <Route path="/" element={<WelcomeDashboard />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/pacientes" element={<FeatureGuard feature="pacientes"><Pacientes /></FeatureGuard>} />
                <Route path="/pacientes/:id" element={<FeatureGuard feature="pacientes"><PacienteDetalhes /></FeatureGuard>} />
                <Route path="/agenda" element={<FeatureGuard feature="agenda"><Agenda /></FeatureGuard>} />
                <Route path="/consultas" element={<FeatureGuard feature="consultas"><Consultas /></FeatureGuard>} />
                <Route path="/consultas/:id" element={<FeatureGuard feature="consultas"><ConsultaDetalhes /></FeatureGuard>} />
                <Route path="/consultas/:id/atender" element={<FeatureGuard feature="consultas"><Atendimento /></FeatureGuard>} />
                <Route path="/profissionais" element={<FeatureGuard feature="profissionais"><Profissionais /></FeatureGuard>} />
                <Route path="/profissionais/:id" element={<FeatureGuard feature="profissionais"><ProfissionalDetalhes /></FeatureGuard>} />
                <Route path="/financeiro" element={<FeatureGuard feature="financeiro"><Financeiro /></FeatureGuard>} />
                <Route path="/estoque" element={<FeatureGuard feature="estoque"><Estoque /></FeatureGuard>} />
                <Route path="/leads" element={<Navigate to="/crm" replace />} />
                <Route path="/crm" element={<FeatureGuard feature="crm"><CRM /></FeatureGuard>} />
                <Route path="/comunicacao" element={<FeatureGuard feature="comunicacao"><Comunicacao /></FeatureGuard>} />
                <Route path="/galeria" element={<FeatureGuard feature="galeria"><Galeria /></FeatureGuard>} />
                <Route path="/crm/chat/:leadId" element={<FeatureGuard feature="crm"><LeadChat /></FeatureGuard>} />
                <Route path="/crm/playbook/new" element={<FeatureGuard feature="crm"><PlaybookEdit /></FeatureGuard>} />
                <Route path="/crm/playbook/:objectionId/edit" element={<FeatureGuard feature="crm"><PlaybookEdit /></FeatureGuard>} />
                <Route path="/configuracoes" element={<FeatureGuard feature="configuracoes"><Configuracoes /></FeatureGuard>} />
                <Route path="/configuracoes/notificacoes" element={<Navigate to="/configuracoes?tab=notificacoes" replace />} />
                <Route path="/configuracoes/whatsapp" element={<Navigate to="/configuracoes?tab=whatsapp" replace />} />
                <Route path="/configuracoes/api" element={<Navigate to="/configuracoes?tab=api" replace />} />
                <Route path="/documentacao" element={<Documentacao />} />

                {/* Conta do usuário */}
                <Route path="/conta/perfil" element={<Perfil />} />
                <Route path="/conta/seguranca" element={<Seguranca />} />

                {/* Corporate routes — require corporate roles */}
                <Route path="/corporativo" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoDashboard /></ProtectedRoute>} />
                <Route path="/corporativo/unidades" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoUnidades /></ProtectedRoute>} />
                <Route path="/corporativo/unidades/nova" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoUnidadeForm /></ProtectedRoute>} />
                <Route path="/corporativo/unidades/:id" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoUnidadeDetalhes /></ProtectedRoute>} />
                <Route path="/corporativo/unidades/:id/editar" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoUnidadeForm /></ProtectedRoute>} />
                <Route path="/corporativo/usuarios" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoUsuarios /></ProtectedRoute>} />
                <Route path="/corporativo/configuracoes" element={<ProtectedRoute requiredRoles={['admin_corporativo', 'diretor']}><CorporativoConfiguracoes /></ProtectedRoute>} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ErrorBoundary>
  </QueryClientProvider>
);

export default App;
