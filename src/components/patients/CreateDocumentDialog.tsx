import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import PatientAvatar from "@/components/patients/PatientAvatar";
import ConsentFormDialog from "@/components/consent/ConsentFormDialog";
import { usePatients, type PatientRow } from "@/hooks/usePatients";
import { useDebounce } from "@/hooks/useDebounce";
import { formatCPF } from "@/utils/formatters";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Passo de seleção de paciente antes do wizard de consentimento, para criar
 * um documento direto da lista clínica (sem passar pela ficha). Ao escolher o
 * paciente, abre o ConsentFormDialog existente.
 */
const CreateDocumentDialog = ({ open, onOpenChange }: Props) => {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const { data: result, isLoading } = usePatients(debounced, "todos", "todos", "name", 0, 8);
  const patients = result?.data ?? [];

  const [selected, setSelected] = useState<PatientRow | null>(null);

  const pick = (p: PatientRow) => {
    setSelected(p);
    onOpenChange(false); // fecha o seletor; abre o wizard
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Criar documento — escolher paciente</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar paciente por nome, CPF ou telefone..."
                className="pl-9"
              />
            </div>

            <div className="max-h-[320px] space-y-1 overflow-y-auto">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-lg" />
                ))
              ) : patients.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {debounced ? "Nenhum paciente encontrado." : "Digite para buscar um paciente."}
                </p>
              ) : (
                patients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pick(p)}
                    className="flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-muted/60"
                  >
                    <PatientAvatar
                      patientId={p.id}
                      clinicId={p.clinic_id}
                      photoUrl={p.photo_url ?? null}
                      fullName={p.full_name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-foreground">{p.full_name}</span>
                      {p.cpf && (
                        <span className="block truncate font-mono text-xs tabular-nums text-muted-foreground">
                          {formatCPF(p.cpf)}
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {selected && (
        <ConsentFormDialog
          open={!!selected}
          onOpenChange={(v) => {
            if (!v) setSelected(null);
          }}
          patientId={selected.id}
          patientName={selected.full_name}
          patientCpf={selected.cpf}
        />
      )}
    </>
  );
};

export default CreateDocumentDialog;
