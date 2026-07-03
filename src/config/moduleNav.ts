import {
  // Configurações
  Building2,
  SlidersHorizontal,
  Stethoscope,
  ShieldCheck,
  Clock,
  Workflow,
  CalendarCog,
  Users,
  Smartphone,
  Bell,
  FileText,
  Key,
  // Financeiro
  LayoutDashboard,
  ListOrdered,
  ArrowDownCircle,
  ArrowUpCircle,
  TrendingUp,
  PieChart,
  Landmark,
  CreditCard,
  Target,
  CheckSquare,
  // Estoque
  Package,
  FlaskConical,
  ClipboardCheck,
  ArrowLeftRight,
  ShoppingCart,
  Truck,
  BarChart3,
  // Comunicação
  Radio,
  LayoutTemplate,
  // Pacientes
  Cake,
  Activity,
  // Atendimentos
  Pill,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/types/clinic";

export interface SubNavItem {
  label: string;
  tabKey: string;
  icon: LucideIcon;
  roles?: AppRole[];
}

export interface ModuleNav {
  basePath: string;
  title: string;
  defaultTab: string;
  items: SubNavItem[];
}

/** Sub-seções por módulo (espelha as TabsTrigger atuais). Chave = basePath. */
export const MODULE_NAV: Record<string, ModuleNav> = {
  "/configuracoes": {
    basePath: "/configuracoes",
    title: "Configurações",
    defaultTab: "dados",
    items: [
      { label: "Dados da clínica", tabKey: "dados", icon: Building2 },
      { label: "Preferências", tabKey: "preferencias", icon: SlidersHorizontal },
      { label: "Procedimentos", tabKey: "procedimentos", icon: Stethoscope },
      { label: "Convênios", tabKey: "convenios", icon: ShieldCheck },
      { label: "Horários", tabKey: "horarios", icon: Clock },
      { label: "Pipelines", tabKey: "pipelines", icon: Workflow },
      { label: "Agenda", tabKey: "agenda", icon: CalendarCog },
      { label: "Usuários", tabKey: "usuarios", icon: Users },
      { label: "WhatsApp", tabKey: "whatsapp", icon: Smartphone },
      { label: "Notificações", tabKey: "notificacoes", icon: Bell },
      { label: "Documentos", tabKey: "documentos", icon: FileText },
      { label: "API", tabKey: "api", icon: Key },
    ],
  },
  "/financeiro": {
    basePath: "/financeiro",
    title: "Financeiro",
    defaultTab: "dashboard",
    items: [
      { label: "Dashboard", tabKey: "dashboard", icon: LayoutDashboard },
      { label: "Lançamentos", tabKey: "lancamentos", icon: ListOrdered },
      { label: "Contas a Receber", tabKey: "receber", icon: ArrowDownCircle },
      { label: "Contas a Pagar", tabKey: "contas", icon: ArrowUpCircle },
      { label: "Fluxo de Caixa", tabKey: "fluxo", icon: TrendingUp },
      { label: "Categorias", tabKey: "categorias", icon: PieChart },
      { label: "Contas", tabKey: "financeiras", icon: Landmark },
      { label: "Métodos", tabKey: "metodos", icon: CreditCard },
      { label: "Metas", tabKey: "metas", icon: Target },
      { label: "Conciliação", tabKey: "conciliacao", icon: CheckSquare },
    ],
  },
  "/estoque": {
    basePath: "/estoque",
    title: "Estoque",
    defaultTab: "dashboard",
    items: [
      { label: "Dashboard", tabKey: "dashboard", icon: LayoutDashboard },
      { label: "Produtos", tabKey: "produtos", icon: Package },
      { label: "Itens Abertos", tabKey: "abertos", icon: FlaskConical },
      { label: "Contagem", tabKey: "contagem", icon: ClipboardCheck },
      { label: "Movimentações", tabKey: "movimentacoes", icon: ArrowLeftRight },
      { label: "Pedidos", tabKey: "pedidos", icon: ShoppingCart },
      { label: "Fornecedores", tabKey: "fornecedores", icon: Truck },
      { label: "Relatórios", tabKey: "relatorios", icon: BarChart3 },
    ],
  },
  "/comunicacao": {
    basePath: "/comunicacao",
    title: "Comunicação",
    defaultTab: "notificacoes",
    items: [
      { label: "Central de Notificações", tabKey: "notificacoes", icon: Bell },
      { label: "Modelos", tabKey: "modelos", icon: LayoutTemplate },
      { label: "Canais", tabKey: "canais", icon: Radio },
    ],
  },
  "/pacientes": {
    basePath: "/pacientes",
    title: "Pacientes",
    defaultTab: "lista",
    items: [
      { label: "Lista", tabKey: "lista", icon: Users },
      { label: "Aniversariantes", tabKey: "aniversariantes", icon: Cake },
      { label: "Frequência", tabKey: "frequencia", icon: Activity },
      { label: "Documentos", tabKey: "documentos", icon: FileText },
    ],
  },
  "/consultas": {
    basePath: "/consultas",
    title: "Atendimentos",
    defaultTab: "consultas",
    items: [
      { label: "Consultas", tabKey: "consultas", icon: Stethoscope },
      { label: "Prescrições", tabKey: "prescricoes", icon: Pill },
    ],
  },
};

/**
 * Resolve o módulo de 2º nível para um pathname. Match por prefixo de basePath,
 * mas só na própria rota (não em subrotas com :id, ex.: /pacientes/123 ou
 * /consultas/:id, que são páginas de detalhe sem submenu). CRM nunca entra.
 */
export function getModuleNav(pathname: string): ModuleNav | undefined {
  const nav = MODULE_NAV[pathname];
  if (nav) return nav;
  // Aceita trailing slash apenas; subrotas (/x/algo) não têm painel.
  if (pathname.endsWith("/")) return MODULE_NAV[pathname.slice(0, -1)];
  return undefined;
}
