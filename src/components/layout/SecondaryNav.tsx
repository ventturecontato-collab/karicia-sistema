import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { getModuleNav, type ModuleNav, type SubNavItem } from "@/config/moduleNav";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { slugFromHref, subKey } from "@/config/features";

// Mesma curva/duração do rail principal (AppSidebar) para o "voltar" coerente.
const PANEL_EASE = [0.4, 0, 0.2, 1] as const;
const PANEL_DURATION = 0.25;
const PANEL_WIDTH = 224; // w-56

/** Subsessões visíveis conforme acesso por usuário (override + preset do papel). */
function useVisibleItems(nav: ModuleNav | undefined): SubNavItem[] {
  const { canAccess } = useFeatureAccess();
  if (!nav) return [];
  const slug = slugFromHref(nav.basePath);
  return nav.items.filter((it) => canAccess(subKey(slug, it.tabKey)));
}

/**
 * Painel fixo de 2º nível (desktop). Lista as sub-seções do módulo ativo.
 * Some quando a rota não tem submenu (ex.: /crm, /dashboard, detalhes).
 */
export const SecondaryNav = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nav = getModuleNav(location.pathname);
  const items = useVisibleItems(nav);

  // Painel aberto ao entrar no módulo; recolhe ao escolher uma subsessão.
  // Reabre SÓ com clique no módulo no rail (navega p/ base, sem ?tab=).
  const [open, setOpen] = useState(true);

  // Clicar o módulo no rail leva à base sem ?tab=/?view= → reabre o painel.
  // Escolher uma subsessão acrescenta ?tab= → não reabre (fica recolhido).
  const hasSubParam = searchParams.has("tab") || searchParams.has("view");
  useEffect(() => {
    if (!hasSubParam) setOpen(true);
  }, [location.pathname, location.search, hasSubParam]);

  if (!nav || items.length === 0) return null;

  const activeKey =
    searchParams.get("tab") ?? searchParams.get("view") ?? nav.defaultTab;

  return (
    <>
      <motion.nav
        aria-label={`Seções de ${nav.title}`}
        initial={false}
        animate={{ width: open ? PANEL_WIDTH : 0 }}
        transition={{ duration: PANEL_DURATION, ease: PANEL_EASE }}
        className="sticky top-0 z-20 hidden h-full shrink-0 overflow-hidden bg-card lg:block"
      >
        <div className="flex h-full w-56 flex-col border-r border-border">
          <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
            <h2 className="truncate font-display text-base font-bold text-foreground">{nav.title}</h2>
          </div>
          <div className="flex-1 space-y-0.5 overflow-y-auto p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((item) => {
              const active = item.tabKey === activeKey;
              const Icon = item.icon;
              return (
                <Link
                  key={item.tabKey}
                  to={`${nav.basePath}?tab=${item.tabKey}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors",
                    active
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </motion.nav>
    </>
  );
};

/**
 * Versão mobile: chips horizontais roláveis no topo do conteúdo (lg:hidden).
 */
export const SecondaryNavMobile = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const nav = getModuleNav(location.pathname);
  const items = useVisibleItems(nav);

  if (!nav || items.length === 0) return null;

  const activeKey =
    searchParams.get("tab") ?? searchParams.get("view") ?? nav.defaultTab;

  const go = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", key);
    next.delete("view");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const active = item.tabKey === activeKey;
        const Icon = item.icon;
        return (
          <button
            key={item.tabKey}
            type="button"
            onClick={() => go(item.tabKey)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
};

export default SecondaryNav;
