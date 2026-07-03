import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Home,
  MessageSquare,
  Plus,
  Users,
  CalendarDays,
  UserPlus,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

import { useCorporate } from "@/hooks/useCorporateAuth";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { moduleKey, slugFromHref } from "@/config/features";
import { NavLink } from "@/components/NavLink";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/clinic";

interface BottomNavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  end?: boolean;
  roles: AppRole[];
}

// 4 itens fixos (2 de cada lado do FAB central)
const bottomNavItems: BottomNavItem[] = [
  {
    title: "Início",
    href: "/",
    icon: Home,
    end: true,
    roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao", "financeiro", "estoque", "usuario"],
  },
  {
    title: "CRM",
    href: "/crm",
    icon: MessageSquare,
    roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao"],
  },
  {
    title: "Agenda",
    href: "/agenda",
    icon: CalendarDays,
    roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao", "usuario"],
  },
  {
    title: "Pacientes",
    href: "/pacientes",
    icon: Users,
    roles: ["admin_corporativo", "diretor", "gestor_unidade", "gestao", "medico", "recepcao"],
  },
];

interface QuickAction {
  title: string;
  description: string;
  icon: LucideIcon;
  to: string;
  iconBg: string;
  iconColor: string;
}

const quickActions: QuickAction[] = [
  {
    title: "Novo lead",
    description: "Adicionar lead ao pipeline do CRM",
    icon: UserPlus,
    to: "/crm",
    iconBg: "bg-pastel-lavender",
    iconColor: "text-pastel-lavender-foreground",
  },
  {
    title: "Novo paciente",
    description: "Cadastrar paciente da clínica",
    icon: Users,
    to: "/pacientes",
    iconBg: "bg-pastel-sky",
    iconColor: "text-pastel-sky-foreground",
  },
  {
    title: "Nova consulta",
    description: "Agendar consulta na agenda",
    icon: Stethoscope,
    to: "/consultas",
    iconBg: "bg-pastel-mint",
    iconColor: "text-pastel-mint-foreground",
  },
];

const MobileBottomNav = () => {
  const { isAllClinicsView } = useCorporate();
  const { canAccess } = useFeatureAccess();
  const navigate = useNavigate();
  const [actionsOpen, setActionsOpen] = useState(false);

  // Bottom nav e o FAB sao apenas para a visao de clinica (nao corporativa)
  if (isAllClinicsView) return null;

  const visibleItems = bottomNavItems.filter((item) =>
    canAccess(moduleKey(slugFromHref(item.href))),
  );

  // Divide em duas metades para encaixar o FAB no meio
  const leftItems = visibleItems.slice(0, 2);
  const rightItems = visibleItems.slice(2, 4);

  return (
    <>
      {/* Barra inferior — visivel apenas em mobile/tablet, escondida em desktop */}
      <nav
        aria-label="Navegação principal"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 lg:hidden",
          // Glass premium + safe area
          "border-t border-border/60 bg-background/85 backdrop-blur-xl backdrop-saturate-150",
          "shadow-[0_-4px_20px_-8px_rgb(0_0_0/0.08)]",
        )}
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
      >
        <ul className="grid h-16 grid-cols-5 items-center px-2">
          {leftItems.map((item) => (
            <BottomNavTab key={item.href} item={item} />
          ))}

          {/* FAB central */}
          <li className="flex justify-center">
            <button
              type="button"
              onClick={() => setActionsOpen(true)}
              aria-label="Criar novo"
              className={cn(
                "-mt-6 flex h-14 w-14 items-center justify-center rounded-full",
                "bg-primary text-primary-foreground",
                "shadow-[0_8px_24px_-4px_hsl(var(--primary)/0.45)]",
                "ring-4 ring-background",
                "transition-transform duration-200",
                "active:scale-95 hover:scale-105",
                "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40",
              )}
            >
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </button>
          </li>

          {rightItems.map((item) => (
            <BottomNavTab key={item.href} item={item} />
          ))}

          {/* Fillers caso o usuario tenha menos de 4 abas visiveis */}
          {leftItems.length < 2 &&
            Array.from({ length: 2 - leftItems.length }).map((_, i) => (
              <li key={`l-filler-${i}`} aria-hidden />
            ))}
          {rightItems.length < 2 &&
            Array.from({ length: 2 - rightItems.length }).map((_, i) => (
              <li key={`r-filler-${i}`} aria-hidden />
            ))}
        </ul>
      </nav>

      {/* Sheet de quick actions disparado pelo FAB */}
      <Sheet open={actionsOpen} onOpenChange={setActionsOpen}>
        <SheetContent
          side="bottom"
          className={cn(
            "rounded-t-2xl border-t border-border/60 bg-background p-0",
            "max-h-[85vh]",
          )}
        >
          <div
            className="px-5 pb-5 pt-4"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.25rem)" }}
          >
            {/* Drag handle visual */}
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-muted-foreground/20" />

            <SheetHeader className="text-left">
              <SheetTitle className="heading-card">Criar novo</SheetTitle>
              <SheetDescription className="body-muted">
                Escolha o que você quer adicionar agora.
              </SheetDescription>
            </SheetHeader>

            <ul className="mt-5 space-y-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <li key={action.to}>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        navigate(action.to);
                      }}
                      className={cn(
                        "group flex w-full items-center gap-4 rounded-xl border border-border/60 bg-card p-4 text-left",
                        "transition-colors hover:border-border hover:bg-muted/40",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                          action.iconBg,
                          action.iconColor,
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block heading-card">{action.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {action.description}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

interface BottomNavTabProps {
  item: BottomNavItem;
}

const BottomNavTab = ({ item }: BottomNavTabProps) => {
  const Icon = item.icon;
  return (
    <li>
      <NavLink
        to={item.href}
        end={item.end}
        className={cn(
          "flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5",
          "text-[10px] font-medium text-muted-foreground transition-colors",
          "hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        )}
        activeClassName="text-primary"
      >
        <Icon className="h-5 w-5" aria-hidden />
        <span className="leading-none">{item.title}</span>
      </NavLink>
    </li>
  );
};

export default MobileBottomNav;
