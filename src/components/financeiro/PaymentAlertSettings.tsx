import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { usePaymentAlerts } from "@/hooks/usePaymentAlerts";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const ADVANCE_OPTIONS = [1, 3, 7];
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i);

export default function PaymentAlertSettings({ open, onOpenChange }: Props) {
  const { settings, updateSettings } = usePaymentAlerts();

  const [enabled, setEnabled] = useState(true);
  const [channels, setChannels] = useState<string[]>(["in_app"]);
  const [advanceDays, setAdvanceDays] = useState<number[]>([1, 3, 7]);
  const [sendHour, setSendHour] = useState(8);

  useEffect(() => {
    if (settings) {
      setEnabled(settings.alerts_enabled);
      setChannels(settings.channels);
      setAdvanceDays(settings.advance_days);
      setSendHour(settings.send_hour);
    }
  }, [settings]);

  const toggleDay = (day: number) => {
    setAdvanceDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync({
        alerts_enabled: enabled,
        channels,
        advance_days: advanceDays,
        send_hour: sendHour,
      });
      toast.success("Configurações salvas!");
      onOpenChange(false);
    } catch {
      toast.error("Erro ao salvar configurações");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Configurações de Alertas</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Enable/Disable */}
          <div className="flex items-center justify-between">
            <Label htmlFor="alerts-enabled">Alertas ativados</Label>
            <Switch id="alerts-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>

          {/* Channels */}
          <div className="space-y-3">
            <Label>Canais de notificação</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox checked disabled />
                <span className="text-sm">In-app (sempre ativo)</span>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={channels.includes("email")}
                  onCheckedChange={(checked) =>
                    setChannels((prev) =>
                      checked ? [...prev, "email"] : prev.filter((c) => c !== "email")
                    )
                  }
                />
                <span className="text-sm">Email</span>
                <Badge variant="outline" className="text-[10px]">Em breve</Badge>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={channels.includes("whatsapp")}
                  onCheckedChange={(checked) =>
                    setChannels((prev) =>
                      checked ? [...prev, "whatsapp"] : prev.filter((c) => c !== "whatsapp")
                    )
                  }
                />
                <span className="text-sm">WhatsApp</span>
                <Badge variant="outline" className="text-[10px]">Em breve</Badge>
              </div>
            </div>
          </div>

          {/* Advance days */}
          <div className="space-y-3">
            <Label>Antecedência dos alertas</Label>
            <div className="flex gap-2">
              {ADVANCE_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    advanceDays.includes(day)
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {day} dia{day > 1 ? "s" : ""}
                </button>
              ))}
            </div>
          </div>

          {/* Send hour */}
          <div className="space-y-2">
            <Label>Horário de envio</Label>
            <Select value={String(sendHour)} onValueChange={(v) => setSendHour(Number(v))}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HOUR_OPTIONS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {String(h).padStart(2, "0")}:00
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button onClick={handleSave} className="w-full" disabled={updateSettings.isPending}>
            {updateSettings.isPending ? "Salvando..." : "Salvar Configurações"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
