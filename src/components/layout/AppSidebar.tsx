import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import venttureLogo from "@/assets/ventture-logo.jpg";
import { useAuth } from "@/hooks/useAuth";
import { useCorporate } from "@/hooks/useCorporateAuth";
import ClinicSelector from "@/components/corporate/ClinicSelector";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { moduleKey, slugFromHref } from "@/config/features";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Home,
  Users,
  CalendarDays,
  Stethoscope,
  DollarSign,
  Package,
  MessageSquare,
  UserCog,
  Building2,
  MapPin,
  BarChart3,
  Settings,
  BookOpen,
  Images,
  Megaphone,
} from "lucide-react";
import type { NavItem, AppRole } from "@/types/clinic";
import { usePaymentAlerts } from "@/hooks/usePaymentAlerts";

// ── Navegação agrupada (grupos são cosméticos; permissão é por item.roles) ──
interface NavGroup {
  id: string;
  items: NavItem[];
}

const ALL_ROLES: AppRole[] = [
  "admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao", "financeiro", "estoque", "usuario",
];

const unitGroups: NavGroup[] = [
  {
    id: "geral",
    items: [
      { title: "Início", href: "/", icon: Home, roles: ALL_ROLES, unitOnly: true },
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ALL_ROLES, unitOnly: true },
    ],
  },
  {
    id: "atendimento",
    items: [
      { title: "Pacientes", href: "/pacientes", icon: Users, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao"], unitOnly: true },
      { title: "Agenda", href: "/agenda", icon: CalendarDays, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao", "usuario"], unitOnly: true },
      { title: "Consultas", href: "/consultas", icon: Stethoscope, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico"], unitOnly: true },
      { title: "Profissionais", href: "/profissionais", icon: UserCog, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao"], unitOnly: true },
    ],
  },
  {
    id: "gestao",
    items: [
      { title: "Financeiro", href: "/financeiro", icon: DollarSign, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "financeiro"], unitOnly: true },
      { title: "Estoque", href: "/estoque", icon: Package, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "estoque"], unitOnly: true },
    ],
  },
  {
    id: "relacionamento",
    items: [
      { title: "CRM", href: "/crm", icon: MessageSquare, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao"], unitOnly: true },
      { title: "Comunicação", href: "/comunicacao", icon: Megaphone, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao"], unitOnly: true },
      { title: "Galeria", href: "/galeria", icon: Images, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico"], unitOnly: true },
    ],
  },
  {
    id: "sistema",
    items: [
      { title: "Configurações", href: "/configuracoes", icon: Settings, roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao"], unitOnly: true },
    ],
  },
];

const corporateGroups: NavGroup[] = [
  {
    id: "corporativo",
    items: [
      { title: "Dashboard Executivo", href: "/corporativo", icon: Building2, roles: ["admin_corporativo", "diretor"], corporateOnly: true },
      { title: "Unidades", href: "/corporativo/unidades", icon: MapPin, roles: ["admin_corporativo", "diretor"], corporateOnly: true },
      { title: "Usuários", href: "/corporativo/usuarios", icon: Users, roles: ["admin_corporativo"], corporateOnly: true },
      { title: "Financeiro Consolidado", href: "/corporativo/financeiro", icon: DollarSign, roles: ["admin_corporativo", "diretor", "financeiro"], corporateOnly: true },
      { title: "Relatórios", href: "/corporativo/relatorios", icon: BarChart3, roles: ["admin_corporativo", "diretor"], corporateOnly: true },
      { title: "Configurações", href: "/corporativo/configuracoes", icon: Settings, roles: ["admin_corporativo"], corporateOnly: true },
    ],
  },
];

const isExactRoute = (href: string) => href === "/" || href === "/corporativo";

// ── Item do rail ──
const RailItem = ({
  item,
  expanded,
  active,
  badge,
}: {
  item: NavItem;
  expanded: boolean;
  active: boolean;
  badge?: number;
}) => {
  const [hovered, setHovered] = useState(false);
  const Icon = item.icon;
  return (
    <div className="relative">
      <Link
        to={item.href}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          "group relative flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2.5 cursor-pointer transition-colors",
          active
            ? "text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        {/* Indicador ativo: barra + glow + card (azul royal) */}
        {active && (
          <>
            <motion.span
              layoutId="sidebarActive"
              className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
              style={{ boxShadow: "0 0 12px 2px hsl(var(--primary) / 0.5)" }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
            />
            <span className="absolute inset-0 rounded-lg bg-primary/10" />
          </>
        )}

        <div className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center">
          <Icon className="h-5 w-5" />
          {/* Badge colapsado */}
          {!expanded && badge != null && badge > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </div>

        <span
          className={cn(
            "relative z-10 whitespace-nowrap text-sm font-medium transition-opacity duration-150",
            expanded ? "opacity-100" : "opacity-0",
          )}
        >
          {item.title}
        </span>

        {/* Badge expandido */}
        {badge != null && badge > 0 && (
          <span
            className={cn(
              "relative z-10 ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground transition-opacity duration-150",
              expanded ? "opacity-100" : "opacity-0",
            )}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </Link>

      {/* Tooltip quando colapsado */}
      <AnimatePresence>
        {!expanded && hovered && (
          <motion.div
            initial={{ opacity: 0, x: -8, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -8, scale: 0.96 }}
            transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
            className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-foreground px-3 py-1.5 text-sm font-medium text-background shadow-lg"
          >
            {item.title}
            <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-foreground" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const RailSeparator = () => (
  <div className="mx-3 my-2 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
);

// ── Item do drawer mobile (sempre com rótulo) ──
const MobileNavItem = ({
  item,
  active,
  badge,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  badge?: number;
  onNavigate: () => void;
}) => {
  const Icon = item.icon;
  return (
    <Link
      to={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {active && (
        <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
      )}
      <Icon className="h-5 w-5 shrink-0" />
      <span className="flex-1 truncate">{item.title}</span>
      {badge != null && badge > 0 && (
        <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
};

interface AppSidebarProps {
  navOpen: boolean;
  setNavOpen: (open: boolean) => void;
}

const AppSidebar = ({ navOpen, setNavOpen }: AppSidebarProps) => {
  const { roles } = useAuth();
  const { isAllClinicsView, activeClinicRoles } = useCorporate();
  const { alertCount } = usePaymentAlerts();
  const { canAccess } = useFeatureAccess();
  const location = useLocation();
  const [hovered, setHovered] = useState(false);

  // Hover abre temporariamente; o hambúrguer (navOpen) fixa aberto.
  const expanded = navOpen || hovered;

  const groups = isAllClinicsView ? corporateGroups : unitGroups;

  const effectiveRoles: AppRole[] = activeClinicRoles.length > 0 ? activeClinicRoles : roles;
  const isGestaoLevel = effectiveRoles.some((r) =>
    ["gestao", "gestor_unidade", "admin_corporativo", "diretor"].includes(r),
  );

  const visibleGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) =>
        isAllClinicsView
          ? effectiveRoles.some((r) => item.roles.includes(r)) || effectiveRoles.length === 0
          : canAccess(moduleKey(slugFromHref(item.href))),
      ),
    }))
    .filter((g) => g.items.length > 0);

  const showDocs = isAllClinicsView || canAccess(moduleKey("documentacao"));

  const isActive = (href: string) =>
    isExactRoute(href) ? location.pathname === href : location.pathname.startsWith(href);

  const docItem: NavItem = { title: "Documentação", href: "/documentacao", icon: BookOpen, roles: [], unitOnly: true };

  return (
    <>
      {/* Rail desktop */}
      <motion.aside
        className="hidden h-full shrink-0 flex-col border-r border-border bg-card lg:flex"
        initial={false}
        animate={{ width: expanded ? 248 : 64 }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Seletor de clínica */}
        <div className="shrink-0 pt-3">
          <ClinicSelector collapsed={!expanded} />
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {visibleGroups.map((group, i) => (
            <div key={group.id}>
              {i > 0 && <RailSeparator />}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <RailItem
                    key={item.href}
                    item={item}
                    expanded={expanded}
                    active={isActive(item.href)}
                    badge={item.href === "/financeiro" && isGestaoLevel ? alertCount : undefined}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Documentação */}
        {showDocs && (
          <div className="shrink-0 border-t border-border px-2 py-2">
            <RailItem item={docItem} expanded={expanded} active={isActive("/documentacao")} />
          </div>
        )}
      </motion.aside>

      {/* Drawer mobile (nav completa) — disparado pelo hambúrguer do topbar */}
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col gap-0 border-border bg-card p-0 text-foreground lg:hidden"
        >
          <SheetHeader className="flex h-16 shrink-0 flex-row items-center gap-2.5 border-b border-border px-5 text-left">
            <img src={venttureLogo} alt="ventture health" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
            <SheetTitle className="font-display text-lg text-foreground">
              <span className="font-light">ventture</span><span className="font-bold text-primary">health</span>
            </SheetTitle>
          </SheetHeader>

          <div className="shrink-0 pt-3">
            <ClinicSelector collapsed={false} />
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {visibleGroups.map((group, i) => (
              <div key={group.id}>
                {i > 0 && <RailSeparator />}
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <MobileNavItem
                      key={item.href}
                      item={item}
                      active={isActive(item.href)}
                      badge={item.href === "/financeiro" && isGestaoLevel ? alertCount : undefined}
                      onNavigate={() => setNavOpen(false)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {showDocs && (
            <div className="shrink-0 border-t border-border px-2 py-2">
              <MobileNavItem item={docItem} active={isActive("/documentacao")} onNavigate={() => setNavOpen(false)} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
};

export default AppSidebar;
