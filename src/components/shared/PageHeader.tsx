import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/**
 * Header padrao de pagina. Substitui os varios `<h1 className="font-display text-2xl font-bold">`
 * espalhados pelo codigo e garante hierarquia tipografica consistente.
 *
 * Ex:
 *   <PageHeader title="Pipeline" subtitle="Gerencie seus leads"
 *               icon={<Kanban className="h-5 w-5" />}
 *               action={<Button>Novo lead</Button>} />
 */
export function PageHeader({ title, subtitle, icon, action, className }: PageHeaderProps) {
  return (
    <header className={cn("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0 flex-1">
        <h1 className="heading-page flex items-center gap-2">
          {icon ? <span className="text-primary">{icon}</span> : null}
          <span className="truncate">{title}</span>
        </h1>
        {subtitle ? <p className="subheading-page mt-1">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}

export default PageHeader;
