import { Wifi, WifiOff, QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Props {
  status: "connected" | "disconnected" | "qr_pending";
  phoneNumber?: string | null;
}

const statusConfig = {
  connected: {
    label: "Conectado",
    variant: "default" as const,
    icon: Wifi,
    className: "bg-emerald-500 hover:bg-emerald-600",
  },
  disconnected: {
    label: "Desconectado",
    variant: "secondary" as const,
    icon: WifiOff,
    className: "",
  },
  qr_pending: {
    label: "Aguardando pareamento",
    variant: "outline" as const,
    icon: QrCode,
    className: "border-amber-400 text-amber-600",
  },
};

const ConnectionStatus = ({ status, phoneNumber }: Props) => {
  const config = statusConfig[status] || statusConfig.disconnected;
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2">
      <Badge variant={config.variant} className={config.className}>
        <Icon className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
      {status === "connected" && phoneNumber && (
        <span className="text-xs text-muted-foreground">+{phoneNumber}</span>
      )}
    </div>
  );
};

export default ConnectionStatus;
