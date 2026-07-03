import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, LayoutGrid, List, Users } from "lucide-react";
import { useProfessionals, useProfessionalSchedules, useProfessionalRegistrations, useProfessionalStats } from "@/hooks/useProfessionals";
import ProfessionalCard from "@/components/profissionais/ProfessionalCard";
import ProfessionalTable from "@/components/profissionais/ProfessionalTable";
import ProfessionalFormDialog from "@/components/profissionais/ProfessionalFormDialog";
import DeactivateDialog from "@/components/profissionais/DeactivateDialog";
import type { ProfessionalRow } from "@/hooks/useProfessionals";

const TYPE_CHIPS = [
  { value: "all", label: "Todos" },
  { value: "doctor", label: "Médicos" },
  { value: "dentist", label: "Dentistas" },
  { value: "physiotherapist", label: "Fisioterapeutas" },
  { value: "psychologist", label: "Psicólogos" },
];

const Profissionais = () => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [formOpen, setFormOpen] = useState(false);
  const [editingProfessional, setEditingProfessional] = useState<ProfessionalRow | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<ProfessionalRow | null>(null);

  const { data: professionals = [], isLoading } = useProfessionals(search, statusFilter, undefined, typeFilter, sortBy);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Profissionais</h1>
          <p className="text-sm text-muted-foreground">Gerencie médicos e colaboradores da clínica</p>
        </div>
        <Button onClick={() => { setEditingProfessional(null); setFormOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" />Novo Profissional
        </Button>
      </div>

      {/* Type chips */}
      <div className="flex flex-wrap gap-2">
        {TYPE_CHIPS.map(chip => (
          <Badge
            key={chip.value}
            variant={typeFilter === chip.value ? "default" : "outline"}
            className="cursor-pointer"
            onClick={() => setTypeFilter(chip.value)}
          >
            {chip.label}
          </Badge>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome, especialidade..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Ativos</SelectItem>
            <SelectItem value="inactive">Inativos</SelectItem>
            <SelectItem value="all">Todos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="name_asc">Nome A-Z</SelectItem>
            <SelectItem value="name_desc">Nome Z-A</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex border rounded-md">
          <Button variant={view === "cards" ? "secondary" : "ghost"} size="icon" className="h-9 w-9" onClick={() => setView("cards")}>
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant={view === "table" ? "secondary" : "ghost"} size="icon" className="h-9 w-9" onClick={() => setView("table")}>
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : professionals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h3 className="text-lg font-medium text-foreground">Nenhum profissional encontrado</h3>
          <p className="text-sm text-muted-foreground mt-1">Cadastre o primeiro profissional da clínica</p>
          <Button className="mt-4" onClick={() => setFormOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />Cadastrar Profissional
          </Button>
        </div>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {professionals.map(p => (
            <ProfessionalCardWrapper
              key={p.id}
              professional={p}
              onEdit={() => { setEditingProfessional(p); setFormOpen(true); }}
              onDeactivate={() => setDeactivateTarget(p)}
            />
          ))}
        </div>
      ) : (
        <ProfessionalTable professionals={professionals} />
      )}

      {/* Dialogs */}
      <ProfessionalFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        professional={editingProfessional}
      />

      {deactivateTarget && (
        <DeactivateDialog
          open={!!deactivateTarget}
          onOpenChange={open => !open && setDeactivateTarget(null)}
          professionalId={deactivateTarget.id}
          professionalName={deactivateTarget.full_name || deactivateTarget.name}
          isActive={deactivateTarget.is_active}
        />
      )}
    </div>
  );
};

// Wrapper to load per-card data
const ProfessionalCardWrapper = ({ professional, onEdit, onDeactivate }: { professional: ProfessionalRow; onEdit: () => void; onDeactivate: () => void }) => {
  const { data: schedules } = useProfessionalSchedules(professional.id);
  const { data: registrations } = useProfessionalRegistrations(professional.id);
  const { data: stats } = useProfessionalStats(professional.id);
  const primaryReg = registrations?.find(r => r.is_primary) || registrations?.[0] || null;

  return (
    <ProfessionalCard
      professional={professional}
      stats={stats}
      schedules={schedules}
      registration={primaryReg}
      onEdit={onEdit}
      onDeactivate={onDeactivate}
    />
  );
};

export default Profissionais;
