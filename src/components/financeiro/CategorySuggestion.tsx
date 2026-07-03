import type { FinancialCategory } from "@/hooks/useCategories";
import { ICON_MAP } from "./CategoryBadge";
import { Tag, Sparkles } from "lucide-react";

interface Props {
  suggestions: FinancialCategory[];
  onSelect: (name: string) => void;
}

export default function CategorySuggestion({ suggestions, onSelect }: Props) {
  if (suggestions.length === 0) return null;
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
        <Sparkles className="h-3 w-3" /> Sugestões:
      </span>
      {suggestions.map((cat) => {
        const Icon = ICON_MAP[cat.icon_name] || Tag;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelect(cat.name)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors hover:opacity-80"
            style={{ backgroundColor: `${cat.color_hex}18`, color: cat.color_hex, border: `1px solid ${cat.color_hex}30` }}
          >
            <Icon className="h-2.5 w-2.5" />
            {cat.name}
          </button>
        );
      })}
    </div>
  );
}
