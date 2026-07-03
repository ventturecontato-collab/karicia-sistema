import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface Props {
  rawKey: string | null;
  onClose: () => void;
}

const ApiKeyRevealDialog = ({ rawKey, onClose }: Props) => {
  const copy = () => {
    if (rawKey) {
      navigator.clipboard.writeText(rawKey);
      toast.success("API key copiada!");
    }
  };

  return (
    <Dialog open={!!rawKey} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>API Key criada com sucesso</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Copie esta chave agora. Ela <strong>não poderá ser visualizada novamente</strong> após fechar esta janela.
            </p>
          </div>

          <div className="relative">
            <pre className="rounded-lg bg-muted p-4 pr-12 text-sm font-mono break-all whitespace-pre-wrap">
              {rawKey}
            </pre>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2"
              onClick={copy}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>

          <div className="text-xs text-muted-foreground space-y-1">
            <p>Use no header das suas requisições:</p>
            <pre className="rounded bg-muted p-2 font-mono text-[11px]">
              Authorization: Bearer {rawKey?.substring(0, 12)}...
            </pre>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose}>Entendi, já copiei</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApiKeyRevealDialog;
