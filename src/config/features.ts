import type { LucideIcon } from "lucide-react";
import {
  Home,
  LayoutDashboard,
  Users,
  CalendarDays,
  Stethoscope,
  UserCog,
  DollarSign,
  Package,
  MessageSquare,
  Megaphone,
  Images,
  Settings,
  BookOpen,
} from "lucide-react";
import type { AppRole } from "@/types/clinic";
import { MODULE_NAV } from "@/config/moduleNav";

/**
 * Catálogo central de FEATURES (módulos + subsessões) para controle de acesso
 * por usuário. O `defaultRoles` espelha os `item.roles` da navegação atual →
 * sem override, o comportamento é idêntico ao de hoje (preset por papel).
 *
 * Modelo: papel = preset; tabela `user_feature_access` guarda overrides por
 * usuário/clínica. Ver useFeatureAccess.
 */

export const ALL_ROLES: AppRole[] = [
  "admin_corporativo",
  "diretor",
  "gestor_unidade",
  "gestao",
  "medico",
  "recepcao",
  "financeiro",
  "estoque",
  "usuario",
];

const GESTAO: AppRole[] = ["admin_corporativo", "diretor", "gestor_unidade", "gestao"];

export interface FeatureModule {
  slug: string;
  label: string;
  icon: LucideIcon;
  href: string;
  defaultRoles: AppRole[];
}

export const FEATURE_MODULES: FeatureModule[] = [
  { slug: "inicio", label: "Início", icon: Home, href: "/", defaultRoles: ALL_ROLES },
  { slug: "dashboard", label: "Dashboard", icon: LayoutDashboard, href: "/dashboard", defaultRoles: ALL_ROLES },
  { slug: "pacientes", label: "Pacientes", icon: Users, href: "/pacientes", defaultRoles: [...GESTAO, "medico", "recepcao"] },
  { slug: "agenda", label: "Agenda", icon: CalendarDays, href: "/agenda", defaultRoles: [...GESTAO, "medico", "recepcao", "usuario"] },
  { slug: "consultas", label: "Atendimentos", icon: Stethoscope, href: "/consultas", defaultRoles: [...GESTAO, "medico"] },
  { slug: "profissionais", label: "Profissionais", icon: UserCog, href: "/profissionais", defaultRoles: GESTAO },
  { slug: "financeiro", label: "Financeiro", icon: DollarSign, href: "/financeiro", defaultRoles: [...GESTAO, "financeiro"] },
  { slug: "estoque", label: "Estoque", icon: Package, href: "/estoque", defaultRoles: [...GESTAO, "estoque"] },
  { slug: "crm", label: "CRM", icon: MessageSquare, href: "/crm", defaultRoles: GESTAO },
  { slug: "comunicacao", label: "Comunicação", icon: Megaphone, href: "/comunicacao", defaultRoles: GESTAO },
  { slug: "galeria", label: "Galeria", icon: Images, href: "/galeria", defaultRoles: [...GESTAO, "medico"] },
  { slug: "configuracoes", label: "Configurações", icon: Settings, href: "/configuracoes", defaultRoles: GESTAO },
  { slug: "documentacao", label: "Documentação", icon: BookOpen, href: "/documentacao", defaultRoles: ALL_ROLES },
];

export const FEATURE_BY_SLUG: Record<string, FeatureModule> = Object.fromEntries(
  FEATURE_MODULES.map((f) => [f.slug, f]),
);

export const moduleKey = (slug: string) => `mod:${slug}`;
export const subKey = (slug: string, tabKey: string) => `sub:${slug}/${tabKey}`;

/** Deriva o slug de um href de navegação ("/" → "inicio", "/financeiro" → "financeiro"). */
export function slugFromHref(href: string): string {
  if (href === "/") return "inicio";
  return href.replace(/^\//, "").split("/")[0];
}

/** Subsessões de um módulo (reusa o registry de 2º nível). */
export function subFeaturesForSlug(slug: string): { key: string; label: string }[] {
  const nav = MODULE_NAV[`/${slug}`];
  if (!nav) return [];
  return nav.items.map((it) => ({ key: it.tabKey, label: it.label }));
}

/** Preset por papel — mesma lógica do filtro atual da navegação. */
export function roleAllows(defaultRoles: AppRole[], effectiveRoles: AppRole[]): boolean {
  if (effectiveRoles.length === 0) return true;
  return defaultRoles.some((r) => effectiveRoles.includes(r));
}
