import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  qrCode: string | null;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

const QRCodeDisplay = ({ qrCode, onRefresh, isRefreshing }: Props) => {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="rounded-xl border-2 border-dashed border-emerald-300 bg-white p-4">
        {qrCode ? (
          <img
            src={qrCode.startsWith("data:") ? qrCode : `data:image/png;base64,${qrCode}`}
            alt="QR Code WhatsApp"
            className="h-64 w-64"
          />
        ) : (
          <div className="flex h-64 w-64 items-center justify-center text-sm text-muted-foreground">
            Gerando QR Code...
          </div>
        )}
      </div>
      <div className="text-center space-y-2">
        <p className="text-sm font-medium">Escaneie o QR Code com seu WhatsApp</p>
        <p className="text-xs text-muted-foreground">
          Abra o WhatsApp &gt; Menu &gt; Aparelhos Conectados &gt; Conectar Aparelho
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onRefresh} disabled={isRefreshing}>
        <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
        Gerar novo QR Code
      </Button>
    </div>
  );
};

export default QRCodeDisplay;
