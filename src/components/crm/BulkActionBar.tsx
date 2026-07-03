import { Button } from "@/components/ui/button";
import { ArrowRightLeft, X } from "lucide-react";

interface Props {
  /** Quantidade de leads selecionados. Se 0, a barra não renderiza. */
  count: number;
  /** Abre o dialog de mover em batch. */
  onMove: () => void;
  /** Limpa a seleção e sai do modo de seleção. */
  onClear: () => void;
}

/**
 * Barra de ações em lote — sticky no bottom da viewport quando há leads
 * selecionados. Aparece dentro do AppLayout, então respeita a sidebar
 * desktop e fica acima do BottomNav mobile.
 */
const BulkActionBar = ({ count, onMove, onClear }: Props) => {
  if (count <= 0) return null;

  return (
    <div
      role="region"
      aria-label="Ações em lote"
      className="fixed inset-x-0 bottom-0 z-30 px-4 pb-4 sm:px-6 lg:left-64 lg:pb-4"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)" }}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-border/60 bg-card/90 px-4 py-3 shadow-[0_8px_32px_-12px_rgb(0_0_0/0.25)] backdrop-blur-xl backdrop-saturate-150 animate-fade-in">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-display text-sm font-bold tabular-nums">
          {count}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-semibold text-foreground">
            {count === 1 ? "1 lead selecionado" : `${count} leads selecionados`}
          </p>
          <p className="hidden text-xs text-muted-foreground sm:block">
            Mova vários leads para outro stage ou pipeline de uma vez.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="gap-1.5"
            aria-label="Limpar seleção"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Limpar</span>
          </Button>
          <Button onClick={onMove} size="sm" className="gap-1.5">
            <ArrowRightLeft className="h-4 w-4" />
            Mover {count > 1 ? `(${count})` : ""}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BulkActionBar;
