import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, X } from "lucide-react";
import type { ConsultationFilters } from "@/hooks/useConsultations";

interface ConsultaFiltersProps {
  filters: ConsultationFilters;
  onFiltersChange: (filters: ConsultationFilters) => void;
  professionals: Array<{ id: string; name: string }>;
}

const quickFilters: Array<{ key: ConsultationFilters["quickFilter"]; label: string }> = [
  { key: "today", label: "Hoje" },
  { key: "tomorrow", label: "Amanhã" },
  { key: "week", label: "Esta Semana" },
  { key: "agendadas", label: "Agendadas" },
  { key: "em_andamento", label: "Em Andamento" },
  { key: "finalizadas", label: "Finalizadas" },
];

const ConsultaFilters = ({ filters, onFiltersChange, professionals }: ConsultaFiltersProps) => {
  const setFilter = (key: keyof ConsultationFilters, value: any) => {
    onFiltersChange({ ...filters, [key]: value || undefined });
  };

  const hasActiveFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-3">
      {/* Quick filters */}
      <div className="flex flex-wrap gap-2">
        {quickFilters.map((f) => (
          <Badge
            key={f.key}
            variant={filters.quickFilter === f.key ? "default" : "outline"}
            className="cursor-pointer px-3 py-1.5 text-xs transition-colors"
            onClick={() => setFilter("quickFilter", filters.quickFilter === f.key ? undefined : f.key)}
          >
            {f.label}
          </Badge>
        ))}
      </div>

      {/* Search + advanced filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[250px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar paciente, CPF, profissional..."
            value={filters.search || ""}
            onChange={(e) => setFilter("search", e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={filters.status || "all"} onValueChange={(v) => setFilter("status", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pendente">Agendada</SelectItem>
            <SelectItem value="confirmada">Confirmada</SelectItem>
            <SelectItem value="em_atendimento">Em Andamento</SelectItem>
            <SelectItem value="finalizada">Finalizada</SelectItem>
            <SelectItem value="cancelada">Cancelada</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.professionalId || "all"} onValueChange={(v) => setFilter("professionalId", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Profissional" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {professionals.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.paymentStatus || "all"} onValueChange={(v) => setFilter("paymentStatus", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Pagamento" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pago">Pago</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="plano_saude">Plano de Saúde</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => onFiltersChange({})}>
            <X className="h-4 w-4" />
            Limpar
          </Button>
        )}
      </div>
    </div>
  );
};

export default ConsultaFilters;
