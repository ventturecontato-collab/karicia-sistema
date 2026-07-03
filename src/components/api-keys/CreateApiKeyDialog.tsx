import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateApiKey } from "@/hooks/useApiKeys";

const SCOPE_GROUPS = [
  { label: "Leads", scopes: [{ value: "leads:read", label: "Leitura" }, { value: "leads:write", label: "Escrita" }] },
  { label: "Consultas", scopes: [{ value: "consultations:read", label: "Leitura" }, { value: "consultations:write", label: "Escrita" }] },
  { label: "Financeiro", scopes: [{ value: "financial:read", label: "Leitura" }, { value: "financial:write", label: "Escrita" }] },
  { label: "Webhooks", scopes: [{ value: "webhooks:read", label: "Leitura" }, { value: "webhooks:write", label: "Escrita" }] },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (rawKey: string) => void;
}

const CreateApiKeyDialog = ({ open, onClose, onCreated }: Props) => {
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [rateLimit, setRateLimit] = useState(60);
  const createKey = useCreateApiKey();

  const toggleScope = (scope: string) => {
    setScopes((prev) => prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]);
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    createKey.mutate(
      { name: name.trim(), scopes, rate_limit: rateLimit },
      {
        onSuccess: (data) => {
          onCreated(data.data.raw_key);
          setName("");
          setScopes([]);
          setRateLimit(60);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nova API Key</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="key-name">Nome</Label>
            <Input id="key-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: n8n produção" />
          </div>

          <div>
            <Label>Permissões (Scopes)</Label>
            <div className="mt-2 space-y-3">
              {SCOPE_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">{group.label}</p>
                  <div className="flex gap-4">
                    {group.scopes.map((scope) => (
                      <label key={scope.value} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={scopes.includes(scope.value)}
                          onCheckedChange={() => toggleScope(scope.value)}
                        />
                        {scope.label}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="rate-limit">Rate Limit (req/min)</Label>
            <Input id="rate-limit" type="number" value={rateLimit} onChange={(e) => setRateLimit(parseInt(e.target.value) || 60)} min={1} max={1000} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleCreate} disabled={!name.trim() || scopes.length === 0 || createKey.isPending}>
            {createKey.isPending ? "Criando..." : "Criar API Key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateApiKeyDialog;
