import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface CreatableOption {
  value: string;
  label: string;
}

export interface CreatableSelectProps {
  value: string | null;
  onChange: (value: string) => void;
  options: CreatableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Rótulo do item de criação (ex.: o nome da entidade: "categoria"). */
  createEntityLabel?: string;
  /** Chamado ao criar via "+ Adicionar". Receba o texto digitado. */
  onCreate?: (query: string) => void | Promise<void>;
  disabled?: boolean;
  className?: string;
}

/**
 * Select com busca + "+ Adicionar" inline (estilo Clínica Experts: criar a
 * entidade relacionada sem sair do modal). Combobox via Popover + Command.
 */
export function CreatableSelect({
  value,
  onChange,
  options,
  placeholder = "Selecione",
  searchPlaceholder = "Buscar...",
  emptyText = "Nada encontrado.",
  createEntityLabel,
  onCreate,
  disabled,
  className,
}: CreatableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = options.find((o) => o.value === value);
  const trimmed = query.trim();
  const exactMatch = options.some(
    (o) => o.label.toLowerCase() === trimmed.toLowerCase(),
  );
  const showCreate = !!onCreate && trimmed.length > 0 && !exactMatch;

  const handleCreate = async () => {
    if (!onCreate || !trimmed) return;
    await onCreate(trimmed);
    setQuery("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput
            placeholder={searchPlaceholder}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            {!showCreate ? <CommandEmpty>{emptyText}</CommandEmpty> : null}
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.label}
                  onSelect={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === opt.value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {opt.label}
                </CommandItem>
              ))}
              {showCreate ? (
                <CommandItem
                  value={`__create__${trimmed}`}
                  onSelect={handleCreate}
                  className="text-primary"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Adicionar {createEntityLabel ? `${createEntityLabel} ` : ""}"{trimmed}"
                </CommandItem>
              ) : null}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default CreatableSelect;
