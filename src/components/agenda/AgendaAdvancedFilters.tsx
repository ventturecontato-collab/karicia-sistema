import { useState } from "react";
import { Filter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { STATUS_LABELS, STATUS_COLORS } from "@/hooks/useAppointments";

const APPOINTMENT_TYPES = [
  { value: "consulta", label: "Consulta" },
  { value: "retorno", label: "Retorno" },
  { value: "exame", label: "Exame" },
  { value: "procedimento", label: "Procedimento" },
];

const ALL_STATUSES = Object.keys(STATUS_LABELS);

export interface AdvancedFilters {
  statuses: string[];
  types: string[];
  patientSearch: string;
}

interface Props {
  filters: AdvancedFilters;
  onChange: (filters: AdvancedFilters) => void;
}

export function AgendaAdvancedFilters({ filters, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(filters.patientSearch);

  const activeCount =
    filters.statuses.length +
    filters.types.length +
    (filters.patientSearch ? 1 : 0);

  const toggleStatus = (status: string) => {
    const next = filters.statuses.includes(status)
      ? filters.statuses.filter((s) => s !== status)
      : [...filters.statuses, status];
    onChange({ ...filters, statuses: next });
  };

  const toggleAllStatuses = () => {
    const allSelected = filters.statuses.length === ALL_STATUSES.length;
    onChange({ ...filters, statuses: allSelected ? [] : [...ALL_STATUSES] });
  };

  const toggleType = (type: string) => {
    const next = filters.types.includes(type)
      ? filters.types.filter((t) => t !== type)
      : [...filters.types, type];
    onChange({ ...filters, types: next });
  };

  const handleSearchCommit = () => {
    onChange({ ...filters, patientSearch: localSearch.trim() });
  };

  const clearAll = () => {
    setLocalSearch("");
    onChange({ statuses: [], types: [], patientSearch: "" });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs relative">
          <Filter className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Filtros</span>
          {activeCount > 0 && (
            <Badge className="h-4 w-4 p-0 flex items-center justify-center text-[9px] absolute -top-1.5 -right-1.5">
              {activeCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-80 sm:w-96">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            Filtros Avançados
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={clearAll}>
                <X className="h-3 w-3" /> Limpar
              </Button>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Patient search */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">Buscar paciente</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Nome ou CPF..."
                className="h-8 text-xs pl-8"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearchCommit()}
                onBlur={handleSearchCommit}
              />
            </div>
          </div>

          <Separator />

          {/* Status */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Status</Label>
              <button
                className="text-[10px] text-primary hover:underline"
                onClick={toggleAllStatuses}
              >
                {filters.statuses.length === ALL_STATUSES.length ? "Desmarcar todos" : "Selecionar todos"}
              </button>
            </div>
            <div className="space-y-1.5">
              {ALL_STATUSES.map((status) => (
                <label
                  key={status}
                  className="flex items-center gap-2 cursor-pointer py-0.5"
                >
                  <Checkbox
                    checked={filters.statuses.includes(status)}
                    onCheckedChange={() => toggleStatus(status)}
                    className="h-3.5 w-3.5"
                  />
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[status] }}
                  />
                  <span className="text-xs">{STATUS_LABELS[status]}</span>
                </label>
              ))}
            </div>
          </div>

          <Separator />

          {/* Type */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">Tipo de consulta</Label>
            <div className="space-y-1.5">
              {APPOINTMENT_TYPES.map((type) => (
                <label
                  key={type.value}
                  className="flex items-center gap-2 cursor-pointer py-0.5"
                >
                  <Checkbox
                    checked={filters.types.includes(type.value)}
                    onCheckedChange={() => toggleType(type.value)}
                    className="h-3.5 w-3.5"
                  />
                  <span className="text-xs">{type.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
