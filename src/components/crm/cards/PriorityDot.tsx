import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface Props {
  priority: string | null | undefined;
  className?: string;
}

const priorityClass: Record<string, string> = {
  alta: "bg-destructive",
  media: "bg-amber-400",
  baixa: "bg-slate-300",
};

const priorityLabel: Record<string, string> = {
  alta: "Prioridade alta",
  media: "Prioridade média",
  baixa: "Prioridade baixa",
};

const PriorityDot = ({ priority, className }: Props) => {
  if (!priority) return null;
  const cls = priorityClass[priority] ?? "bg-slate-300";
  const label = priorityLabel[priority] ?? "Prioridade";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn("inline-block h-2 w-2 flex-shrink-0 rounded-full", cls, className)}
          aria-label={label}
        />
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
};

export default PriorityDot;
