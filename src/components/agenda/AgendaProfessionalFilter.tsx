import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, Search } from "lucide-react";
import type { Professional } from "@/hooks/useAppointments";

interface Props {
  professionals: Professional[];
  selected: string[];
  onChange: (ids: string[]) => void;
}

export function AgendaProfessionalFilter({ professionals, selected, onChange }: Props) {
  const [search, setSearch] = useState("");
  const filtered = professionals.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const allSelected = selected.length === 0 || selected.length === professionals.length;

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  const toggleAll = () => {
    if (allSelected) onChange([]);
    else onChange(professionals.map((p) => p.id));
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
          <Users className="h-3.5 w-3.5" />
          Profissionais
          {!allSelected && selected.length > 0 && (
            <Badge variant="secondary" className="h-4 px-1 text-[10px]">
              {selected.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 pl-7 text-xs"
          />
        </div>
        <label className="flex items-center gap-2 px-1 py-1 text-xs cursor-pointer hover:bg-muted/50 rounded">
          <Checkbox checked={allSelected} onCheckedChange={toggleAll} className="h-3.5 w-3.5" />
          <span className="font-medium">Todos</span>
        </label>
        <div className="max-h-40 overflow-y-auto space-y-0.5 mt-1">
          {filtered.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-2 px-1 py-1 text-xs cursor-pointer hover:bg-muted/50 rounded"
            >
              <Checkbox
                checked={allSelected || selected.includes(p.id)}
                onCheckedChange={() => toggle(p.id)}
                className="h-3.5 w-3.5"
              />
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: p.color_hex || "#3B82F6" }}
              />
              <span className="truncate">{p.name}</span>
            </label>
          ))}
          {filtered.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">Nenhum encontrado</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
