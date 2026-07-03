import { useApiKeys, useUpdateApiKey, useDeleteApiKey, type ApiKey } from "@/hooks/useApiKeys";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Trash2, Copy } from "lucide-react";
import { toast } from "sonner";

interface Props {
  onCreateClick: () => void;
}

const ApiKeysList = ({ onCreateClick }: Props) => {
  const { data: keys = [], isLoading } = useApiKeys();
  const updateKey = useUpdateApiKey();
  const deleteKey = useDeleteApiKey();

  const copyPrefix = (prefix: string) => {
    navigator.clipboard.writeText(prefix);
    toast.success("Prefixo copiado!");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {keys.length === 0 ? "Nenhuma API key criada." : `${keys.length} chave(s) de API`}
        </p>
        <Button onClick={onCreateClick} size="sm">Nova API Key</Button>
      </div>

      {keys.length > 0 && (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">Nome</th>
                <th className="px-4 py-3 text-left font-medium">Prefixo</th>
                <th className="px-4 py-3 text-left font-medium">Scopes</th>
                <th className="px-4 py-3 text-left font-medium">Rate Limit</th>
                <th className="px-4 py-3 text-left font-medium">Último uso</th>
                <th className="px-4 py-3 text-center font-medium">Ativo</th>
                <th className="px-4 py-3 text-center font-medium">Ações</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key: ApiKey) => (
                <tr key={key.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">{key.name}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => copyPrefix(key.key_prefix)} className="inline-flex items-center gap-1 font-mono text-xs bg-muted px-2 py-1 rounded hover:bg-muted/80">
                      {key.key_prefix}****
                      <Copy className="h-3 w-3" />
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {key.scopes.map((s) => (
                        <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{key.rate_limit}/min</td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {key.last_used_at ? new Date(key.last_used_at).toLocaleString("pt-BR") : "Nunca"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Switch
                      checked={key.is_active}
                      onCheckedChange={(checked) => updateKey.mutate({ id: key.id, is_active: checked })}
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => {
                        if (confirm("Tem certeza que deseja revogar esta API key? Esta ação não pode ser desfeita.")) {
                          deleteKey.mutate(key.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ApiKeysList;
