import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccessibleClinics } from "@/hooks/useAccessibleClinics";
import { useCorporate } from "@/hooks/useCorporateAuth";
import UnitCard from "@/components/corporate/UnitCard";

const statusOptions = [
  { value: "todos", label: "Todos os status" },
  { value: "ativa", label: "Ativa" },
  { value: "inativa", label: "Inativa" },
  { value: "implantacao", label: "Implantação" },
  { value: "fechando", label: "Fechando" },
];

const Unidades = () => {
  const navigate = useNavigate();
  const { clinics, isLoading } = useAccessibleClinics();
  const { isCorporateUser } = useCorporate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");

  const filtered = useMemo(() => {
    return clinics.filter((clinic) => {
      const matchesSearch =
        search.trim() === "" ||
        clinic.name.toLowerCase().includes(search.toLowerCase()) ||
        clinic.city?.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "todos" || clinic.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [clinics, search, statusFilter]);

  const stats = useMemo(() => {
    const total = clinics.length;
    const active = clinics.filter((c) => c.status === "ativa").length;
    const inactive = clinics.filter((c) => c.status === "inativa").length;
    return { total, active, inactive };
  }, [clinics]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Unidades</h1>
          <p className="text-sm text-muted-foreground">
            Gerenciar as unidades da rede
          </p>
        </div>
        {isCorporateUser && (
          <Button onClick={() => navigate("/corporativo/unidades/nova")}>
            <Plus className="mr-2 h-4 w-4" />
            Nova Unidade
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou cidade..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-md bg-primary/10 p-2">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-lg font-semibold">
                {isLoading ? (
                  <Skeleton className="h-5 w-8 inline-block" />
                ) : (
                  stats.total
                )}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-md bg-emerald-500/10 p-2">
              <Building2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Ativas</p>
              <p className="text-lg font-semibold">
                {isLoading ? (
                  <Skeleton className="h-5 w-8 inline-block" />
                ) : (
                  stats.active
                )}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-md bg-gray-400/10 p-2">
              <Building2 className="h-4 w-4 text-gray-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Inativas</p>
              <p className="text-lg font-semibold">
                {isLoading ? (
                  <Skeleton className="h-5 w-8 inline-block" />
                ) : (
                  stats.inactive
                )}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="p-6">
              <Skeleton className="h-4 w-16 mb-3" />
              <Skeleton className="h-5 w-3/4 mb-4" />
              <Skeleton className="h-4 w-1/2 mb-2" />
              <Skeleton className="h-4 w-1/3" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <Building2 className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <h3 className="text-sm font-medium">
            Nenhuma unidade encontrada
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {search || statusFilter !== "todos"
              ? "Tente ajustar os filtros de busca."
              : "Cadastre a primeira unidade da rede."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((clinic) => (
            <UnitCard
              key={clinic.id}
              clinic={clinic}
              onClick={() =>
                navigate(`/corporativo/unidades/${clinic.id}`)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Unidades;
