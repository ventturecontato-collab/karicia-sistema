import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export interface CollapsibleSectionProps {
  children: ReactNode;
  /** Texto do gatilho quando fechado / aberto. */
  labelClosed?: string;
  labelOpen?: string;
  defaultOpen?: boolean;
  className?: string;
}

/**
 * Seção colapsável "Mostrar mais opções" dos modais de criação (estilo
 * Clínica Experts). Esconde campos avançados por padrão.
 */
export function CollapsibleSection({
  children,
  labelClosed = "Mostrar mais opções",
  labelOpen = "Mostrar menos",
  defaultOpen = false,
  className,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={className}>
      <CollapsibleTrigger className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/80">
        <ChevronDown
          className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
        />
        {open ? labelOpen : labelClosed}
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

export default CollapsibleSection;
