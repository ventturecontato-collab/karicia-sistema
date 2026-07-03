import { useState } from "react";
import { Check, ChevronsUpDown, Building2, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { useCorporate } from "@/hooks/useCorporateAuth";
import { cn } from "@/lib/utils";

const ClinicSelector = ({ collapsed = false }: { collapsed?: boolean }) => {
  const {
    accessibleClinics,
    activeClinic,
    isCorporateUser,
    isAllClinicsView,
    switchClinic,
    setAllClinicsView,
  } = useCorporate();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Hide if user has access to only 1 clinic and is not corporate
  if (accessibleClinics.length <= 1 && !isCorporateUser) return null;

  const filtered = accessibleClinics.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.city?.toLowerCase().includes(search.toLowerCase())
  );

  const statusColors: Record<string, string> = {
    ativa: "bg-emerald-500",
    inativa: "bg-gray-400",
    implantacao: "bg-amber-500",
    fechando: "bg-red-500",
  };

  const handleSelect = async (clinicId: string) => {
    await switchClinic(clinicId);
    setOpen(false);
    setSearch("");
  };

  const handleAllClinics = () => {
    setAllClinicsView(true);
    setOpen(false);
    setSearch("");
  };

  return (
    <div className={cn(collapsed ? "flex justify-center px-2 pb-2" : "px-3 pb-2")}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {collapsed ? (
            <Button
              variant="outline"
              size="icon"
              role="combobox"
              aria-expanded={open}
              aria-label={isAllClinicsView ? "Todas as unidades" : activeClinic?.name || "Selecionar unidade"}
              title={isAllClinicsView ? "Todas as Unidades" : activeClinic?.name || "Selecionar unidade"}
              className="h-9 w-9 shrink-0 cursor-pointer border-border bg-muted/40 text-foreground hover:bg-muted"
            >
              {isAllClinicsView ? (
                <Globe className="h-4 w-4 text-primary" />
              ) : (
                <Building2 className="h-4 w-4" />
              )}
            </Button>
          ) : (
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between gap-2 border-border bg-muted/40 text-foreground hover:bg-muted text-xs h-9 cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                {isAllClinicsView ? (
                  <>
                    <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate font-medium">Todas as Unidades</span>
                  </>
                ) : (
                  <>
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{activeClinic?.name || "Selecionar unidade"}</span>
                  </>
                )}
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
            </Button>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <div className="p-2">
            <Input
              placeholder="Buscar unidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 text-xs"
            />
          </div>

          <div className="max-h-60 overflow-y-auto">
            {isCorporateUser && (
              <>
                <button
                  onClick={handleAllClinics}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-xs hover:bg-accent transition-colors",
                    isAllClinicsView && "bg-accent"
                  )}
                >
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  <span className="font-medium">Todas as Unidades</span>
                  {isAllClinicsView && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
                </button>
                <div className="mx-2 border-t border-border" />
              </>
            )}

            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                Nenhuma unidade encontrada
              </div>
            ) : (
              filtered.map((clinic) => (
                <button
                  key={clinic.id}
                  onClick={() => handleSelect(clinic.id)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-xs hover:bg-accent transition-colors",
                    !isAllClinicsView && activeClinic?.id === clinic.id && "bg-accent"
                  )}
                >
                  <div className={cn("h-2 w-2 rounded-full shrink-0", statusColors[clinic.status] || "bg-gray-400")} />
                  <div className="flex flex-col items-start min-w-0">
                    <span className="truncate font-medium">{clinic.name}</span>
                    {clinic.city && (
                      <span className="text-[10px] text-muted-foreground truncate">
                        {clinic.city}{clinic.state ? `, ${clinic.state}` : ""}
                      </span>
                    )}
                  </div>
                  {!isAllClinicsView && activeClinic?.id === clinic.id && (
                    <Check className="ml-auto h-3.5 w-3.5 text-primary shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default ClinicSelector;
