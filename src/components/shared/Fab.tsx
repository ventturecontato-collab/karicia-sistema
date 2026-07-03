import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FabAction } from "./types";

export interface FabProps {
  actions: FabAction[];
  /** Texto acessível do botão principal. */
  label?: string;
  className?: string;
}

/**
 * FAB "+" desktop com leque de ações rápidas (estilo Clínica Experts), espelho
 * do MobileBottomNav. Só aparece em telas grandes (`lg`) — no mobile o
 * MobileBottomNav já cobre. Posiciona fixo no canto inferior direito.
 */
export function Fab({ actions, label = "Ações rápidas", className }: FabProps) {
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return null;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 hidden bg-foreground/10 backdrop-blur-[2px] lg:block"
          onClick={() => setOpen(false)}
        />
      )}
      <div
        className={cn(
          "fixed bottom-6 right-6 z-50 hidden flex-col items-end gap-3 lg:flex",
          className,
        )}
      >
        {open && (
          <div className="flex flex-col items-end gap-2 animate-fade-in">
            {actions.map((action) => (
              <button
                key={action.label}
                onClick={() => {
                  action.onClick();
                  setOpen(false);
                }}
                className="flex items-center gap-2 rounded-full bg-card px-4 py-2 shadow-lg ring-1 ring-border transition-transform hover:-translate-y-0.5"
              >
                <span className="text-sm font-medium text-foreground">{action.label}</span>
                <action.icon className="h-4 w-4 text-primary" />
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105",
            open && "rotate-45",
          )}
          aria-label={label}
          aria-expanded={open}
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>
    </>
  );
}

export default Fab;
