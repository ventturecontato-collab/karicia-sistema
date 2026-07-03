import { AlertTriangle, AlertCircle, Clock, X, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PaymentAlert } from "@/hooks/usePaymentAlerts";

const levelConfig: Record<string, { icon: typeof AlertTriangle; bg: string; border: string; text: string }> = {
  urgent: { icon: AlertTriangle, bg: "bg-destructive/10", border: "border-destructive/30", text: "text-destructive" },
  red: { icon: AlertCircle, bg: "bg-destructive/5", border: "border-destructive/20", text: "text-destructive" },
  yellow: { icon: Clock, bg: "bg-yellow-50 dark:bg-yellow-950", border: "border-yellow-500/20", text: "text-yellow-700 dark:text-yellow-400" },
  blue: { icon: Clock, bg: "bg-blue-50 dark:bg-blue-950", border: "border-blue-500/20", text: "text-blue-700 dark:text-blue-400" },
};

interface Props {
  alert: PaymentAlert;
  onDismiss: (id: string) => void;
  onPay?: (transactionId: string) => void;
}

export default function PaymentAlertCard({ alert, onDismiss, onPay }: Props) {
  const config = levelConfig[alert.alert_level] || levelConfig.blue;
  const Icon = config.icon;

  return (
    <div className={`flex items-start gap-3 rounded-lg border ${config.border} ${config.bg} p-3 transition-colors`}>
      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${config.text} ${alert.alert_level === "urgent" ? "animate-pulse" : ""}`} />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${config.text}`}>{alert.message_content}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        {onPay && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onPay(alert.transaction_id)} title="Pagar">
            <CreditCard className="h-3.5 w-3.5" />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDismiss(alert.id)} title="Dispensar">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
