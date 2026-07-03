import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  level?: 2 | 3;
  className?: string;
}

/**
 * Header de secao dentro de uma pagina (h2/h3). Usar para subdivisoes
 * dentro do conteudo, ex: "Tempos de atendimento", "Funil de conversao".
 */
export function SectionHeader({
  title,
  description,
  action,
  level = 2,
  className,
}: SectionHeaderProps) {
  const Tag = (`h${level}` as unknown) as keyof JSX.IntrinsicElements;
  const headingClass = level === 2 ? "heading-section" : "heading-card";
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <Tag className={cn(headingClass, "truncate")}>{title}</Tag>
        {description ? <p className="body-muted mt-0.5">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export default SectionHeader;
